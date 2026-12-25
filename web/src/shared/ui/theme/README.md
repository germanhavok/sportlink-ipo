# Контракт дизайна SportLink

Правила для всех новых и переработанных экранов сайта. Контракт не меняется по ходу задачи: если чего-то не хватает,
сначала добавьте токен сюда и в `sportlink.css`, а не пишите значение в модуле.

Темы: светлая и тёмная (`html[data-theme]`) и три контрастные темы версии для слабовидящих
(`html[data-a11y-theme='light' | 'dark' | 'beige']`). Экран, который берёт цвета только из токенов, принимает все пять
тем без собственных правил. Настройки `data-a11y-line-height`, `data-a11y-letter-spacing`, `data-a11y-images`
работают глобально — не задавайте `!important` для `line-height`/`letter-spacing` и не прячьте картинки своим способом.

## Эталон стиля

Панели «Хочу участвовать» и «Хочу организовать» на главной (`HomeHero`, классы `.sl-hero*` в `sportlink.css`).
Новые блоки не слабее и не чужеродны им: та же плотность, радиусы, вес заголовков, плоские поверхности без
градиентов и цветных теней. Текст — только тот, что объясняет следующий шаг, условие или результат.
Анимации — только при `prefers-reduced-motion: no-preference`.

## Цвета

В CSS-модулях — ноль HEX, `rgb()`/`rgba()` и именованных цветов. Только переменные:

| Роль | Токен |
|---|---|
| Фон страницы | `--background` |
| Поверхность карточки, панели | `--surface`, `--surface-foreground` |
| Вторичная и третичная поверхность (подложки, дорожки) | `--surface-secondary`, `--surface-tertiary` |
| Основной текст | `--foreground` |
| Второстепенный текст (мета, подписи) | `--muted` |
| Акцент (главное действие, выбор) | `--accent`, `--accent-foreground`, `--accent-hover` |
| Мягкий акцент (подложка выбранного, бейдж) | `--sl-accent-soft`, `--sl-accent-soft-foreground` |
| Второй фирменный цвет (организации) | `--sl-orange` (текст, иконка), `--sl-orange-soft` (подложка) |
| Статусы: текст / подложка | `--sl-success` / `--sl-success-soft`, `--sl-warning` / `--sl-warning-soft`, `--sl-danger` / `--sl-danger-soft` |
| Инверсная поверхность (тёмный блок со светлым текстом) | `--sl-inverse`, `--sl-inverse-foreground` |
| Затемнение под текстом поверх фото | `--sl-scrim` |
| Рамки и разделители | `--border`, `--separator` |
| Поля ввода | `--field-background`, `--field-foreground`, `--field-placeholder`, `--field-border` |
| Фокус | `--focus` |
| Тень приподнятой карточки | `--sl-shadow-raised` (в тёмной теме — рамка, в контрастных — нет) |
| Текст и кнопки на брендовых поверхностях (`.sl-hero`, `.sl-create-aside` и т. п.) | `--sl-on-brand` (белый), `--sl-on-brand-ink` (тёмный); в тёмной теме не меняются, в отличие от `--color-white` |
| Брендовые поверхности и пятна | `--color-brand-violet`, `--color-brand-orange`, `--sl-brand-violet-light`, `--sl-tone-warm`, `--sl-tone-cool`, `--sl-tone-mint` |

В Tailwind-классах — токены `@theme` из `globals.css`: `bg-background`, `text-foreground`, `text-zinc-600`,
`border-zinc-200`, `bg-accent`, `text-accent-foreground` и т. д. Произвольные цвета `bg-[#…]` запрещены.

Цвет не единственный носитель смысла: выбранное — ещё и галочка или рамка, ошибка — ещё и текст.

## Шрифт

Шрифт Inter подключён глобально, `font-family` не задавать. Основной текст — не меньше 16px, второстепенный (мета,
подписи, бейджи) — не меньше 14px. Меньше 14px нельзя нигде, включая `text-xs` и `text-[13px]`.

| Ступень | CSS-переменная | Tailwind | Размер |
|---|---|---|---|
| Заголовок страницы `h1` | `--sl-font-display` | `text-title` | 32–50px |
| Заголовок секции `h2` | `--sl-font-h2` | `text-heading` | 24–34px |
| Заголовок карточки, шага `h3` | `--sl-font-h3` | `text-subtitle` | 22px |
| Малый заголовок `h4` | `--sl-font-h4` | `text-lg` | 18px |
| Вводный абзац | `--sl-font-body-lg` | `text-body-large` | 18px |
| Основной текст | `--sl-font-body` | `text-base` | 16px |
| Мета и подписи | `--sl-font-meta` | `text-sm` | 14px |

Межстрочный: `--sl-leading-tight` (1.15) для заголовков, `--sl-leading-body` (1.5) для текста.

## Брейкпоинты

Mobile-first: базовые стили — для ширины 360px, расширения — только через `min-width`.

| Граница | CSS-модуль | Tailwind |
|---|---|---|
| 480px | `@media (min-width: 480px)` | `mobile-lg:` |
| 768px | `@media (min-width: 768px)` | `tablet-md:` |
| 1024px | `@media (min-width: 1024px)` | `tablet-lg:` |
| 1280px | `@media (min-width: 1280px)` | `desktop:` |

Других значений в новых модулях нет: ни `max-width`-запросов, ни 600/640/760/1000/1100px. `tablet-sm:` (640px) в новом
коде не используем. Допустимы медиа-запросы не по ширине: `(hover: hover)`, `(prefers-reduced-motion: …)`.
На 360px нет горизонтальной прокрутки страницы.

## Касание и фокус

- Интерактивные элементы — не ниже 48px (`--sl-touch-min`, в Tailwind `min-h-12`).
- Фокус: `outline: var(--sl-focus-width) solid var(--focus); outline-offset: var(--sl-focus-offset);` на
  `:focus-visible` / `[data-focus-visible='true']`. `outline: none` без замены запрещён.
- Контролы — HeroUI (`@heroui/react`) или общие компоненты ниже. Голые `<button>`/`<input>`/`<select>` в новых экранах
  не пишем. Ссылки-переходы — `TransitionLink`, стили кнопок — `primaryButtonClassName`/`secondaryButtonClassName`.
- Анимации — только с `prefers-reduced-motion: no-preference` (или `motion-safe:` в Tailwind).

## Радиусы

`--sl-radius-control` (15px) — кнопки и поля, `--sl-radius-inner` (18px) — вложенные карточки и плитки,
`--sl-radius-card` (27px) — панели и крупные карточки, `--sl-radius-pill` — чипы и бейджи.

## Общие компоненты

Пишутся и меняются только в `src/shared/ui/`; экраны их используют, не переопределяя цвета и размеры.

| Компонент | Назначение | Доступность |
|---|---|---|
| `ChoiceCard` (`@/shared/ui/ChoiceCard`) | Крупная карточка выбора с галочкой: виды спорта, варианты ответа | `aria-pressed`, галочка |
| `ChoiceChip` (`@/shared/ui/ChoiceChip`) | Компактный чип выбора ≥ 48px: время, расстояние, уровень | `aria-pressed`, галочка |
| `QuizProgress` (`@/shared/ui/QuizProgress`) | Отдельные скруглённые сегменты и «Шаг 2 из 4»; ставится вверху экрана вопроса в полноэкранной модалке квиза, до старта квиза его нет | `progressbar` с подписью |
| `QuizNav` (`@/shared/ui/QuizNav`) | «Назад» / «Дальше» | недоступная «Дальше» остаётся в фокусе; подсказка — при наведении/фокусе, на телефоне по нажатию на 5 секунд |

Набор выбранных значений считает `selectChoice` из `@/shared/lib/selection`:

```tsx
<div role="group" aria-labelledby={titleId}>
  {options.map((option) => (
    <ChoiceChip
      key={option.value}
      label={option.label}
      isSelected={selected.includes(option.value)}
      onChange={(isSelected) => setSelected(selectChoice(selected, option.value, isSelected, { mode: 'multiple' }))}
    />
  ))}
</div>
```

Группа вариантов всегда подписана (`role="group"` + `aria-labelledby` или `fieldset` + `legend`).

## Проверка перед сдачей

Обе команды по изменённым CSS-модулям должны вернуть пусто:

```sh
grep -nE '#[0-9a-fA-F]{3,8}\b|rgba?\(' <модули>
grep -nE 'font-size:\s*(1[0-3]|[0-9])(\.[0-9]+)?px' <модули>
```

Руками: светлая, тёмная и три контрастные темы; ширина 360 / 768 / 1280px; навигация с клавиатуры.
