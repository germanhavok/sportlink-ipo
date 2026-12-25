'use client';

import { cn } from '@/shared/lib/cn';
import { ChoiceCard } from '@/shared/ui/ChoiceCard';
import { ChoiceChip } from '@/shared/ui/ChoiceChip';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Xmark } from '@gravity-ui/icons';
import { Button, SearchField } from '@heroui/react';
import { useId, useState } from 'react';
import { toggleSport, type IFirstVisitDraft } from '../model/draft';
import { getSportStepView, OTHER_SPORTS_PAGE_SIZE, type IQuizSport } from '../model/sportStep';
import styles from './Quiz.module.css';

export interface IQuizSportsProps {
  draft: IFirstVisitDraft;
  /** Весь каталог видов спорта. */
  sports: IQuizSport[];
  /** id заголовка шага — подпись группы популярных видов. */
  titleId: string;
  disabled: boolean;
  onChange: (draft: IFirstVisitDraft) => void;
}

/**
 * Рендерит шаг «Что вам интересно?»: карточки популярных видов, поиск по всему каталогу
 * и алфавитный список «Показать все» порциями. Выбор множественный; выбранное видно внизу и снимается одним нажатием.
 */
export const QuizSports = ({ draft, sports, titleId, disabled, onChange }: IQuizSportsProps) => {
  const [query, setQuery] = useState('');
  const [isListOpen, setIsListOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(OTHER_SPORTS_PAGE_SIZE);
  const othersTitleId = useId();
  const selectedTitleId = useId();
  const view = getSportStepView(sports, { query, selectedIds: draft.sportIds, isListOpen, visibleCount });
  const hiddenCount = view.listTotal - view.list.length;
  const toggle = (sportId: number, isSelected: boolean) => onChange(toggleSport(draft, sportId, isSelected));

  if (sports.length === 0) {
    return <p className={styles.hint}>Каталог видов спорта пока пуст. Загляните чуть позже.</p>;
  }

  return (
    <div className={styles.answer}>
      <p className={styles.hint}>Отметьте всё, что нравится или хочется попробовать.</p>

      {view.popular.length > 0 && (
        <div role="group" aria-labelledby={titleId} className={styles.popular}>
          {view.popular.map((sport) => (
            <ChoiceCard
              key={sport.id}
              label={sport.name}
              isSelected={draft.sportIds.includes(sport.id)}
              isDisabled={disabled}
              onChange={(isSelected) => toggle(sport.id, isSelected)}
            />
          ))}
        </div>
      )}

      <section aria-labelledby={othersTitleId} className={styles.others}>
        <h4 id={othersTitleId} className={styles.subheading}>
          {view.popular.length > 0 ? 'Другие виды спорта' : 'Виды спорта'}
        </h4>
        <SearchField
          aria-label="Найти вид спорта"
          value={query}
          isDisabled={disabled}
          fullWidth
          onChange={(value) => {
            setQuery(value);
            setVisibleCount(OTHER_SPORTS_PAGE_SIZE);
          }}
        >
          <SearchField.Group className={styles.searchGroup}>
            <SearchField.SearchIcon />
            <SearchField.Input placeholder="Название вида спорта" autoComplete="off" className={styles.searchInput} />
            <SearchField.ClearButton aria-label="Очистить поиск" />
          </SearchField.Group>
        </SearchField>

        <p role="status" className={cn(styles.hint, !view.isSearching && 'sr-only')}>
          {view.isSearching &&
            (view.listTotal > 0
              ? `Нашли: ${view.listTotal}`
              : 'Ничего не нашли. Проверьте название или откройте весь список.')}
        </p>

        {!view.isListShown && view.othersCount > 0 && (
          <Button
            type="button"
            className={cn(secondaryButtonClassName, styles.listButton)}
            isDisabled={disabled}
            onPress={() => setIsListOpen(true)}
          >
            Показать все ({view.othersCount})
          </Button>
        )}

        {view.isListShown && view.list.length > 0 && (
          <div
            role="group"
            aria-label={view.isSearching ? 'Найденные виды спорта' : 'Виды спорта по алфавиту'}
            className={styles.chips}
          >
            {view.list.map((sport) => (
              <ChoiceChip
                key={sport.id}
                label={sport.name}
                isSelected={draft.sportIds.includes(sport.id)}
                isDisabled={disabled}
                onChange={(isSelected) => toggle(sport.id, isSelected)}
              />
            ))}
          </div>
        )}

        {(hiddenCount > 0 || (isListOpen && !view.isSearching && view.popular.length > 0)) && (
          <div className={styles.listActions}>
            {hiddenCount > 0 && (
              <Button
                type="button"
                className={cn(secondaryButtonClassName, styles.listButton)}
                isDisabled={disabled}
                onPress={() => setVisibleCount(view.list.length + OTHER_SPORTS_PAGE_SIZE)}
              >
                Показать ещё {Math.min(hiddenCount, OTHER_SPORTS_PAGE_SIZE)}
              </Button>
            )}
            {isListOpen && !view.isSearching && view.popular.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                className={styles.textButton}
                onPress={() => {
                  setIsListOpen(false);
                  setVisibleCount(OTHER_SPORTS_PAGE_SIZE);
                }}
              >
                Свернуть список
              </Button>
            )}
          </div>
        )}
      </section>

      {view.selected.length > 0 && (
        <div className={styles.selected}>
          <p id={selectedTitleId} className={styles.subheading}>
            Вы выбрали: {view.selected.length}
          </p>
          <ul aria-labelledby={selectedTitleId} className={styles.selectedList}>
            {view.selected.map((sport) => (
              <li key={sport.id}>
                <Button
                  type="button"
                  variant="secondary"
                  className={styles.selectedItem}
                  aria-label={`Убрать: ${sport.name}`}
                  isDisabled={disabled}
                  onPress={() => toggle(sport.id, false)}
                >
                  {sport.name}
                  <Xmark aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
