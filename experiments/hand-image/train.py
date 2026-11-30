"""ASL-HG의 참가자 번호로 분리한 손 사진에서 교차 자세 분류기를 학습합니다."""

import argparse
import hashlib
import json
import os
import random
import re
from collections import Counter, defaultdict
from copy import deepcopy
from io import BytesIO
from pathlib import Path
from time import perf_counter
from zipfile import ZipFile

import numpy as np
import pyarrow.parquet as pq
import torch
from PIL import Image
from torch import nn
from torchvision import transforms
from torchvision.models import mobilenet_v3_small
from torchvision.transforms import functional as F

SEED = 183
SIZE = 128
LABELS = ['crossed', 'v', 'two-together', 'pinch-like', 'other']
CODES = {'R': 0, 'V': 1, 'H': 2, 'U': 2, 'F': 3,
         **dict.fromkeys('ABDGILOSXY', 4)}
SPLITS = {'train': range(1, 8), 'validation': [8], 'test': [9, 10]}
MEAN = (0.485, 0.456, 0.406)
STD = (0.229, 0.224, 0.225)
NAME = re.compile(r'P(\d+)_([A-Z])_(\d+)\.jpg', re.IGNORECASE)


def load_examples(inputs):
    """사진 경로의 실제 참가자 번호를 읽고, 중복 사진과 선택하지 않은 수어를 제외합니다."""
    groups = defaultdict(dict)
    digests = defaultdict(set)
    for path in inputs:
        for batch in pq.ParquetFile(path).iter_batches(columns=['image'], batch_size=256):
            for data in batch.column('image').to_pylist():
                match = NAME.fullmatch(Path(data['path']).name)
                if not match or match[2].upper() not in CODES:
                    continue
                person, code, serial = int(match[1]), match[2].upper(), int(match[3])
                digest = hashlib.sha256(data['bytes']).digest()
                digests[digest].add((person, code))
                groups[person, code].setdefault(digest, (serial, data['bytes']))
    # 파일명상 서로 다른 참가자 또는 자세에 붙은 동일 사진은 모든 그룹에서 제거합니다.
    ambiguous = {digest for digest, owners in digests.items() if len(owners) > 1}
    for digest in ambiguous:
        for key in digests[digest]:
            groups[key].pop(digest)
    print(f'참가자 또는 자세 간에 중복된 동일 JPEG {len(ambiguous)}종 제외', flush=True)
    missing = {(p, code) for ids in SPLITS.values() for p in ids for code in CODES} - {key for key, values in groups.items() if values}
    if missing:
        print(f'사진이 남지 않은 참가자·수어 조합: {sorted(missing)}', flush=True)
    examples = {}
    for split, people in SPLITS.items():
        samples = []
        for person in people:
            for code, cls in CODES.items():
                values = sorted(groups[person, code].values())
                if not values:
                    continue
                count = 50 if cls in (0, 1, 3) else 25 if cls == 2 else 5
                # 한 사람이 연속으로 촬영한 사진은 순서 전반에서 골라 손 위치의 변화를 포함합니다.
                for i in np.linspace(0, len(values)-1, min(count, len(values)), dtype=int):
                    serial, jpeg = values[i]
                    samples.append((person, code, serial, jpeg))
        if {CODES[sample[1]] for sample in samples} != set(range(len(LABELS))):
            raise ValueError(f'{split} 분할에 필요한 클래스가 빠졌습니다.')
        examples[split] = samples
    return examples, len(ambiguous)


def load_synthetic(path):
    """분리 기준에서 train으로 확인한 합성 JPEG만 기존 학습 클래스에 연결합니다."""
    if path is None:
        return []
    mapping = {'crossed': 'R', 'v': 'V', 'two-together': 'U', 'other': 'S'}
    with ZipFile(path) as archive:
        rows = []
        for name in sorted(archive.namelist()):
            parts = name.split('/')
            if len(parts) == 3 and parts[0] == 'train' and parts[1] in mapping and name.lower().endswith('.jpg'):
                rows.append((0, mapping[parts[1]], len(rows), archive.read(name)))
        if {row[1] for row in rows} != set(mapping.values()):
            raise ValueError('합성 ZIP의 학습 클래스 중 빠진 항목이 있습니다.')
        return rows


def weighted_loss(criterion, scores, target, weight):
    """실사 손에 더 큰 비중을 주고 합성 각도는 보강용으로만 사용합니다."""
    return (criterion(scores, target) * weight).sum() / weight.sum()


def prepare(jpeg, augment):
    """미리 잘린 손 주변에 여백을 넣고, 브라우저와 같은 128픽셀 정사각형과 RGB 정규화를 사용합니다."""
    with Image.open(BytesIO(jpeg)) as decoded:
        img = np.asarray(decoded.convert('RGB'))
    height, width, _ = img.shape
    side = round(max(height, width) * (random.uniform(1.11, 1.38) if augment else 1.24))
    top, left = (side - height) // 2, (side - width) // 2
    edge = np.pad(img, ((top, side-height-top), (left, side-width-left), (0, 0)), mode='edge')
    image = Image.fromarray(edge).resize((SIZE, SIZE), Image.Resampling.BILINEAR)
    if augment:
        image = F.rotate(image, random.uniform(-18, 18) + random.choice((0, 0, 0, -90, 90, 180)),
                         interpolation=transforms.InterpolationMode.BILINEAR,
                         fill=tuple(int(x) for x in np.median(img[[0, -1], :, :], axis=(0, 1))))
        if random.random() < 0.5:
            image = F.hflip(image)
        image = F.adjust_brightness(image, random.uniform(0.78, 1.19))
        image = F.adjust_contrast(image, random.uniform(0.78, 1.20))
        image = F.adjust_saturation(image, random.uniform(0.75, 1.22))
        if random.random() < 0.22:
            image = F.gaussian_blur(image, [3, 3])
    return F.normalize(F.to_tensor(image), MEAN, STD)


@torch.inference_mode()
def encode(model, samples, augment=False):
    """고정한 MobileNet 특징을 64장의 사진마다 추출하여 작은 분류층의 학습 입력으로 씁니다."""
    features = []
    for start in range(0, len(samples), 64):
        images = torch.stack([prepare(row[3], augment) for row in samples[start:start+64]])
        features.append(model.avgpool(model.features(images)).flatten(1))
    return torch.cat(features).clone()


def measure(samples, probs, threshold):
    """클래스별 오분류 및 보수적인 임계값에서의 교차 자세 감지 결과를 계산합니다."""
    pred = probs.argmax(1)
    positives = np.array([CODES[s[1]] == 0 for s in samples])
    triggered = (pred == 0) & (probs[:, 0] >= threshold)
    matrix = np.zeros((len(LABELS), len(LABELS)), dtype=int)
    by_code = defaultdict(lambda: {'n': 0, 'crossed_signals': 0})
    by_person = defaultdict(lambda: {'positives': 0, 'detected': 0, 'negatives': 0, 'false_signals': 0})
    for row, guess, signal in zip(samples, pred, triggered, strict=True):
        person, code = row[:2]
        matrix[CODES[code], guess] += 1
        by_code[code]['n'] += 1
        by_code[code]['crossed_signals'] += int(signal)
        pos = CODES[code] == 0
        by_person[str(person)]['positives' if pos else 'negatives'] += 1
        by_person[str(person)]['detected' if pos else 'false_signals'] += int(signal)
    return {
        'n': len(samples), 'argmax_accuracy': float(matrix.trace() / len(samples)),
        'confusion_matrix': matrix.tolist(), 'positives': int(positives.sum()),
        'detected': int((triggered & positives).sum()), 'negatives': int((~positives).sum()),
        'false_signals': int((triggered & ~positives).sum()), 'by_asl_letter': dict(sorted(by_code.items())),
        'by_participant': dict(sorted(by_person.items())),
    }


def score_candidate(model, samples):
    """검증 인원의 교차 감지율과 오경보를 보고 운영 임계값을 선택합니다."""
    model.eval()
    with torch.no_grad():
        scores = model.classifier(encode(model, samples)).softmax(1).numpy()
    for candidate in [*np.arange(0.65, 1.0, 0.025), 1.0]:
        threshold = round(float(candidate), 3)
        stats = measure(samples, scores, threshold)
        if stats['false_signals'] / stats['negatives'] <= 0.01:
            return (stats['detected'], stats['argmax_accuracy']), threshold, stats
    raise RuntimeError('검증 임계값을 선택할 수 없습니다.')


def refine(model, source, validation, criterion, epochs):
    """검증 참가자가 바뀌어도 교차가 보이도록 MobileNet 뒷부분을 추가 학습합니다."""
    best, threshold, stats = score_candidate(model, validation)
    best_weights = deepcopy(model.state_dict())
    best_epoch = 0
    model.features.requires_grad_(False)
    model.features[7:].requires_grad_(True)
    optimizer = torch.optim.AdamW([
        {'params': model.features[7:].parameters(), 'lr': 0.00032},
        {'params': model.classifier.parameters(), 'lr': 0.0012},
    ], weight_decay=0.015)
    for epoch in range(1, epochs+1):
        started = perf_counter()
        # 고정된 BatchNorm 통계를 사용해 소수 촬영자의 색·배경에 과하게 맞추지 않습니다.
        for batch in torch.randperm(len(source)).split(48):
            samples = [source[i] for i in batch.tolist()]
            x = torch.stack([prepare(row[3], augment=random.random() < 0.70) for row in samples])
            y = torch.tensor([CODES[row[1]] for row in samples])
            optimizer.zero_grad()
            w = torch.tensor([0.4 if row[0] == 0 else 1.0 for row in samples])
            loss = weighted_loss(criterion, model(x), y, w)
            loss.backward()
            optimizer.step()
        quality, cutoff, current_stats = score_candidate(model, validation)
        print(f'미세조정 {epoch}/{epochs}, {perf_counter()-started:.1f}초, '
              f'교차 {current_stats["detected"]}/{current_stats["positives"]}, '
              f'오경보 {current_stats["false_signals"]}/{current_stats["negatives"]}', flush=True)
        if quality > best:
            best, threshold, stats, best_epoch = quality, cutoff, current_stats, epoch
            best_weights = deepcopy(model.state_dict())
    model.load_state_dict(best_weights)
    return threshold, stats, best_epoch


def run(args):
    """미리 정한 학습·검증·평가 참가자로 모델을 만들고 ONNX와 평가 결과를 저장합니다."""
    random.seed(SEED)
    torch.manual_seed(SEED)
    torch.set_num_threads(min(os.cpu_count() or 1, 6))
    examples, excluded_duplicates = load_examples(args.inputs)
    for split, items in examples.items():
        print(split, len(items), Counter(LABELS[CODES[s[1]]] for s in items), flush=True)
    model = mobilenet_v3_small()
    model.load_state_dict(torch.load(args.weights, map_location='cpu', weights_only=True))
    model.eval()
    synthetic = load_synthetic(args.synthetic)
    source = examples['train'] + synthetic
    print('합성 학습', len(synthetic), Counter(LABELS[CODES[row[1]]] for row in synthetic), flush=True)
    features = []
    for i in range(4):
        started = perf_counter()
        features.append(encode(model, source, augment=i > 0))
        print(f'특징 추출 {i+1}/4, {perf_counter()-started:.1f}초', flush=True)
    # inference_mode에서 나온 텐서는 복사해 분류층의 역전파 입력으로 사용합니다.
    x = torch.cat(features).clone()
    y = torch.tensor([CODES[row[1]] for row in source] * len(features))
    w = torch.tensor([0.4 if row[0] == 0 else 1.0 for row in source] * len(features))
    head = nn.Linear(x.shape[1], len(LABELS))
    criterion = nn.CrossEntropyLoss(label_smoothing=0.025, reduction='none')
    optimizer = torch.optim.AdamW(head.parameters(), lr=0.006, weight_decay=0.035)
    for _ in range(28):
        for idx in torch.randperm(len(y)).split(128):
            optimizer.zero_grad()
            loss = weighted_loss(criterion, head(x[idx]), y[idx], w[idx])
            loss.backward()
            optimizer.step()
    model.classifier = head.eval()
    threshold, val_stats, selected_epoch = refine(model, source, examples['validation'], criterion, 5)
    with torch.no_grad():
        test_probs = model.classifier(encode(model, examples['test'])).softmax(1).numpy()
    result = {
        'architecture': 'MobileNetV3 Small (ImageNet 전이학습, 5분류)',
        'selected_fine_tuning_epoch': selected_epoch,
        'source': 'ASL-HG, DOI 10.17632/j4y5w2c8w9.1', 'size': SIZE, 'labels': LABELS, 'threshold': threshold,
        'split_participants': {key: list(ids) for key, ids in SPLITS.items()},
        'train_n': len(source), 'real_train_n': len(examples['train']),
        'synthetic_train_n': len(synthetic), 'synthetic_loss_weight': 0.4 if synthetic else None,
        'synthetic_train_classes': dict(Counter(LABELS[CODES[row[1]]] for row in synthetic)),
        'training_views': len(y), 'excluded_ambiguous_jpegs': excluded_duplicates,
        'validation': val_stats,
        'test': measure(examples['test'], test_probs, threshold),
    }
    args.output.mkdir(exist_ok=True, parents=True)
    (args.output / 'model-info.json').write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    torch.onnx.export(model, torch.zeros(1, 3, SIZE, SIZE), args.output / 'hand-image.onnx',
                      input_names=['image'], output_names=['logits'], opset_version=15, dynamo=False)
    sample = next(s for s in examples['test'] if s[1] == 'R')
    inputs = prepare(sample[3], False)[None]
    with torch.no_grad():
        scores = model(inputs).softmax(1)[0].tolist()
    if args.smoke:
        args.smoke.mkdir(exist_ok=True, parents=True)
        np.save(args.smoke / 'sample.npy', inputs.numpy())
        (args.smoke / 'sample-scores.json').write_text(json.dumps(scores), encoding='utf-8')
        (args.smoke / 'sample.jpg').write_bytes(sample[3])
    print(json.dumps(result, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--inputs', type=Path, nargs='+', required=True)
    parser.add_argument('--weights', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--smoke', type=Path)
    parser.add_argument('--synthetic', type=Path, help='까딱 다각도 합성 ZIP. train만 사용합니다.')
    run(parser.parse_args())
