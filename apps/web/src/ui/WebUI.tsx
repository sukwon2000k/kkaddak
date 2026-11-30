import {
  forwardRef,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

/** 공통 버튼입니다. 그림 카드·원형 메뉴·설치형은 전용 HTML 구조를 유지합니다. */
export const WebButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>(
  function WebButton({ className = '', children, type = 'button', ...props }, ref) {
    const specialized = /gesture-picker-card|radial-item|web-skill-row|practice-photo-card/;
    if (window.kkaddakDesktop || specialized.test(className)) {
      return <button ref={ref} type={type} className={className} {...props}>{children}</button>;
    }

    const variant = /danger|skill-delete-trigger/.test(className) ? 'destructive'
      : className.includes('primary') ? 'default'
      : className.includes('secondary') ? 'outline' : 'ghost';
    const selected = props['aria-pressed'] === true || props['aria-current'] === 'page';

    return (
      <Button
        ref={ref}
        type={type}
        variant={variant}
        data-web-ui="button"
        className={cn(
          'h-auto min-h-10 whitespace-normal rounded-lg px-4 py-2.5 text-sm font-semibold leading-5 active:translate-y-0',
          className,
          selected && 'border-primary/20 bg-primary/8 text-primary hover:bg-primary/12',
          className.includes('icon-button') && 'size-10 min-w-10 p-2',
          className.includes('product-manual-link') && 'justify-start px-0 text-white hover:bg-transparent hover:text-blue-200',
          className.includes('product-help-link') && 'h-auto min-h-0 justify-start px-0 text-primary hover:bg-transparent',
        )}
        {...props}
      >
        {children}
      </Button>
    );
  },
);

/** 기존 name·required·change 이벤트를 보존하고 비밀번호 표시만 추가합니다. */
export function WebInput({ type, size, className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  if (window.kkaddakDesktop || ['file', 'checkbox', 'range', 'hidden'].includes(type || '')) {
    return <input type={type} size={size} className={className} {...props} />;
  }

  const field = (
    <Input
      type={type === 'password' && visible ? 'text' : type}
      className={cn('h-11 rounded-lg bg-white text-base md:text-sm', type === 'password' && 'pr-11', className)}
      data-web-ui="input"
      {...props}
      aria-label={props['aria-label'] ?? (type === 'password' ? '비밀번호' : undefined)}
    />
  );
  if (type !== 'password') return field;

  return (
    <div className="relative w-full min-w-0">
      {field}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute right-1 top-1 size-9 text-muted-foreground"
        aria-label={visible ? '비밀번호 숨기기' : '비밀번호 표시'}
        aria-pressed={visible}
        onClick={() => setVisible(current => !current)}
      >
        {visible ? <EyeOff /> : <Eye />}
      </Button>
    </div>
  );
}

/** 네이티브 select의 폼 값과 이벤트를 유지하면서 shadcn 스타일을 씁니다. */
export function WebSelect({ size, className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  if (window.kkaddakDesktop) return <select size={size} className={className} {...props} />;
  return <NativeSelect className={cn('h-11 w-full rounded-lg bg-white text-sm', className)} data-web-ui="select" {...props} />;
}

/** 슬라이더의 배열 값을 기존 설정에서 쓰는 단일 숫자로 변환합니다. */
export function WebSlider({ value, onChange, thumbLabel, label, min, max, step = 1 }: {
  value: number;
  onChange: (value: number) => void;
  thumbLabel: string;
  label?: (value: number) => string;
  min: number;
  max: number;
  step?: number;
}) {
  return (
    <Slider
      className="my-4 w-full"
      value={[value]}
      min={min}
      max={max}
      step={step}
      thumbLabel={thumbLabel}
      thumbValueText={label?.(value)}
      onValueChange={values => onChange(values[0])}
    />
  );
}

/** 손 선택과 작업 모드를 키보드로 이동할 수 있는 탭으로 표시합니다. */
export function WebSegmentedControl({ value, data, onChange, disabled, 'aria-label': label }: {
  value: string;
  data: { value: string; label: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
  fullWidth?: boolean;
  'aria-label': string;
}) {
  return (
    <Tabs value={value} onValueChange={onChange} className="w-full">
      <TabsList aria-label={label} className="flex h-11 w-full rounded-lg bg-muted p-1">
        {data.map(item => (
          <TabsTrigger key={item.value} value={item.value} disabled={disabled}
            className="min-h-9 flex-1 rounded-md text-sm data-[state=active]:text-primary">
            {item.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

/** 스위치 라벨과 접근 가능한 이름을 함께 연결합니다. */
export function WebSwitch({ label, checked, onChange }: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <label htmlFor={id} className="text-sm font-medium text-foreground">{label}</label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/** 숨긴 파일 입력과 공통 버튼을 연결하며 같은 파일을 다시 선택할 수 있게 초기화합니다. */
export function WebFileButton({ accept, onChange, children }: {
  accept: string;
  onChange: (file: File | null) => void;
  children: (props: { onClick: () => void }) => ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={input} type="file" accept={accept} hidden onChange={event => {
        onChange(event.currentTarget.files?.[0] ?? null);
        event.currentTarget.value = '';
      }} />
      {children({ onClick: () => input.current?.click() })}
    </>
  );
}
