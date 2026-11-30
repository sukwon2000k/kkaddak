# 까딱 손 사진 모델 실험


## 다각도 합성 보강 모델

실사 1,640장과 합성 692장으로 다시 학습했어요. 합성은 교차, V자, 두 손가락 나란히, 주먹을 각 173장씩 썼고 학습 손실에 0.4배 가중치를 적용했어요. 가림이 큰 `review/` 이미지는 학습에 넣지 않았어요. 두 사진 모델은 같은 분류 클래스와 교차 점수 기준 0.65를 씁니다.

| 실사 사진 평가 | 기존 실사 모델 | 실사 + 다각도 합성 |
| --- | ---: | ---: |
| 검증 참가자 한 명의 교차 자세 검출 | 0/50 | 20/50 |
| 별도 평가 참가자 두 명의 교차 자세 검출 | 100/100 | 91/100 |
| 별도 평가의 비교 자세를 교차로 오인 | 0/400 | 0/400 |

이 자료의 실사 검증·평가 결과는 카메라의 모든 각도에서 잘 잡힌다는 의미와는 달라요. 손가락이 겹치거나 화면 밖에 나가 MediaPipe가 추적하지 못한 경우엔 사진 모델의 입력도 없어요. 실제 사용자의 스크롤 자세에서 얼마나 잘 작동하는지는 카메라를 켜서 비교할 수 있어요.

기존 학습 실행 명령에 `--synthetic KKADDAK_gojo_synthetic_multiview.zip`을 추가하면 합성 보강 모델을 다시 만들 수 있어요. 결과는 `public/gesture-image-model-multiview`로 지정하세요. 합성 손 리그는 Innerscene이 CC0로 공개한 [Posable anatomical right hand](https://www.innerscene.com/tools/library/3d-parts/posable-anatomical-right-hand-f6098b4f)를 바탕으로 했어요.

Windows에서는 압축을 푼 뒤 `start-windows.cmd`를 실행하세요. 까딱이 열리면 **제스처 실험 → 카메라 연결**을 누르세요. 손 사진 모델과 기존 자세 판정이 같은 프레임에서 어떤 결과를 내는지 볼 수 있어요. 오른손 또는 왼손을 선택하고, **평가 시도 → 2초 촬영**으로 결과를 남길 수 있어요. 비교할 자세는 **일상 동작**을 고르고 메모에 V, 스크롤 또는 실제 집게를 적어주세요.

브라우저가 CPU에서 내장 ONNX를 실행해요. MediaPipe가 잡은 손 주위에 여백을 두고, 교차 여부는 그 안의 사진으로 판단해요. 손을 추적하지 못하면 사진도 분류하지 못해요. 교차 점수는 모델의 출력값이에요. **이미지도 기록**을 선택한 경우에만 촬영 이미지가 결과 JSON에 들어가요. 실험 화면은 컴퓨터 제어 명령을 실행하지 않아요.

## 무량공처 자세와 오인식 확인

**기대 자세 → 무량공처 → 실제 학습 사진으로 자세 보기**에서 학습 사진의 손 모양을 먼저 보세요. 사용 중인 손을 선택하고, 손목부터 손끝까지 보이게 한 뒤 검지와 중지 끝을 교차하세요. 약지와 새끼를 접고 엄지를 그 위에 얹습니다. 손바닥을 카메라 쪽으로 향하게 해서 1초 정도 멈춰보세요.

기본 추적이 선택한 손을 잡고, 검지 또는 중지가 뻗어 있는 프레임만 사진 추론에 사용해요. 교차 판정은 0.4초 이상 이어져야 후보로 표시합니다. 주먹이나 추적 상실이 들어오면 진행 중인 후보를 바로 지워요. 사진 분류 모델과 점수 기준은 기존 버전과 같아서 다른 사람의 손 모양과 각도에 따른 인식 한계가 남아 있습니다.

실험 화면에 표시된 P1_R_1.jpg는 학습에 사용한 ASL-HG의 원본 JPEG이며, 출처와 라이선스는 아래 목록을 확인하세요.

## 콩을 바로 테스트하기

제스처 실험의 **콩 · 관절 규칙**은 카메라가 선택한 손을 잡으면 바로 작동해요. 검지와 새끼손가락을 펴고, 엄지 끝에 중지와 약지 끝을 모아 0.4초 유지하면 **콩 감지**가 표시돼요. 별도 학습 예시나 새 모델 다운로드가 필요 없어요. 같은 화면의 개인 학습(kNN)과 무량공처 사진 모델은 각각 독립적으로 표시돼요.

**평가 시도 → 2초 촬영**으로 측정하면 인식 프레임 수와 0.4초 유지 결과가 표와 JSON에 기록돼요. 비교할 때는 실제 집게, V, 두 손가락 스크롤과 손끝 배치가 비슷한 뿔 모양을 시도해보세요. 손을 너무 옆으로 돌려 중지나 약지 끝이 가려지면 판정이 보류될 수 있어요. 세 손끝이 같은 위치에 겹치는 두 자세는 카메라 각도에 따라 구분이 어려울 수 있어요.

## 기존 실사 모델의 학습 사진과 평가

| 사진 원본 | 모델이 구분하는 자세 |
| --- | --- |
| ASL R | 검지·중지 교차, 무량공처 후보 |
| ASL V | V자 |
| ASL H, U | 가로 또는 세로로 붙인 두 손가락, 스크롤과 비교할 정지 자세 |
| ASL F | 엄지와 검지를 맞댄 집게 유사 자세. 까딱의 실제 드래그 자세와 중지·약지·새끼 위치가 다를 수 있어요. |
| ASL A, B, D, G, I, L, O, S, X, Y | 기타 손 모양 |

이미지에 있는 참가자 번호를 기준으로 7명(1~7번)을 학습, 1명(8번)을 검증, 2명(9~10번)을 평가에 썼어요. 서로 다른 참가자나 자세에 중복된 같은 JPEG 199종을 빼고, 학습 사진은 1,640장을 사용했어요. 기존 MobileNetV3 Small의 ImageNet 가중치를 가져와 새 분류층을 학습하고 일부 층을 미세조정했어요.

교차 점수 기준 0.65에서 평가 참가자 두 명의 교차 사진 100장 중 100장을 감지했고, 비교 사진 400장에서는 교차 감지가 없었어요. 검증 참가자 한 명의 교차 사진 50장은 모두 놓쳤어요. 여러 장이 같은 사람의 비슷한 자세를 찍은 사진이고, 성능이 사람과 각도에 따라 크게 달랐어요. 실제 웹캠의 스크롤 동작과 드래그 집게는 각각 따로 확인해야 해요. 콩은 위의 관절 규칙으로 확인할 수 있어요.

참가자별 결과와 다섯 클래스 간 오분류 건수는 `public/gesture-image-model/model-info.json`에 있어요.

## 학습 재현

원본 사진은 압축 파일에 포함하지 않았어요. 아래 공개 데이터의 `data/train-00000-of-00001.parquet`, `data/test-00000-of-00001.parquet`과 TorchVision의 MobileNetV3 Small 초기 가중치 `mobilenet_v3_small-047dcff4.pth`를 준비하세요. 데이터 제공자가 만든 train/test 파일은 모두 읽되, 학습 코드에서 참가자 번호로 새로 분할해요.

Python 환경에는 PyTorch CPU, TorchVision, Pillow, NumPy, PyArrow, ONNX가 필요해요. 이번에는 Python 3.12, PyTorch 2.15.0+cpu, TorchVision 0.29.2+cpu를 썼어요.

```powershell
python experiments/hand-image/train.py --inputs asl-train.parquet asl-test.parquet --weights mobilenet_v3_small-047dcff4.pth --output public/gesture-image-model
npm.cmd run build
```

### 출처

- **ASL-HG**, Md. Famidul Islam Pranto, Md. Rifatul Islam, Md. Ali Akbor, Nabonita Ghosh, Md. Rahatun Alam, Sudipto Chaki, Md Masudul Islam. 원본 CC BY 4.0. 참가자 재분할, 중복 제거, 자세 선별·재라벨링, 정규화 및 증강을 적용했어요. [원본](https://doi.org/10.17632/j4y5w2c8w9.1) · [Parquet 공개본](https://huggingface.co/datasets/juanjodurillo/asl-hg) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **TorchVision MobileNetV3 Small**. [모델 문서](https://docs.pytorch.org/vision/stable/models/generated/torchvision.models.mobilenet_v3_small.html) · [초기 가중치](https://download.pytorch.org/models/mobilenet_v3_small-047dcff4.pth)
- **ONNX Runtime Web 1.23.2**, Microsoft. [프로젝트](https://github.com/microsoft/onnxruntime) · [MIT 라이선스](https://github.com/microsoft/onnxruntime/blob/main/LICENSE)
