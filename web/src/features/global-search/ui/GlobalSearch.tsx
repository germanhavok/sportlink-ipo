'use client';

import { cn } from '@/shared/lib/cn';
import { useBrowserTimeZone } from '@/shared/ui/EventTime';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { useTransitionRouter } from '@/shared/ui/TransitionLink/lib/useTransitionRouter';
import { ArrowRight, Magnifier, Xmark } from '@gravity-ui/icons';
import { Button, ComboBox, Input, ListBox, Modal, SearchField } from '@heroui/react';
import { useContext, useId, useState } from 'react';
import { Autocomplete, Collection, ComboBoxStateContext, Header, Text } from 'react-aria-components';
import {
  buildSearchGroups,
  countSearchResults,
  getAllEventsHref,
  getSearchStatus,
  type ISearchGroup,
  type ISearchItem,
  type ISearchSources,
  type ISearchStatus,
} from '../model/searchResults';
import { GLOBAL_SEARCH_MAX_LENGTH, GLOBAL_SEARCH_MIN_LENGTH, useGlobalSearch } from '../model/useGlobalSearch';
import styles from './GlobalSearch.module.css';

const PLACEHOLDER = 'События, организации, спорт';
const SEARCH_LABEL = 'Поиск мероприятий, организаций и видов спорта';

export interface IGlobalSearchProps {
  className?: string;
}

interface ISearchResultsProps {
  groups: ISearchGroup[];
  /** Закрывает полноэкранный поиск после перехода к находке. */
  onNavigate?: () => void;
}

/** Рендерит группы находок с заголовками; стрелки и Enter обрабатывает поле, к которому привязан список. */
const SearchResults = ({ groups, onNavigate }: ISearchResultsProps) => (
  <ListBox aria-label="Результаты поиска" className={styles.list} items={groups} renderEmptyState={() => null}>
    {(group) => (
      <ListBox.Section id={group.id} className={styles.section}>
        <Header className={styles.heading}>{group.title}</Header>
        <Collection items={group.items}>
          {(item: ISearchItem) => (
            <ListBox.Item
              id={item.id}
              textValue={item.title}
              href={item.href}
              className={cn(styles.item, item.isAction && styles.action)}
              render={(props) =>
                'href' in props ? (
                  <TransitionLink
                    {...props}
                    onClick={(event) => {
                      props.onClick?.(event);
                      onNavigate?.();
                    }}
                  />
                ) : (
                  <div {...props} />
                )
              }
            >
              <Text slot="label" className={styles.title}>
                {item.title}
                {item.isAction && (
                  <ArrowRight aria-hidden="true" width={18} height={18} className={styles.actionIcon} />
                )}
              </Text>
              {item.description && (
                <Text slot="description" className={styles.description}>
                  {item.description}
                </Text>
              )}
            </ListBox.Item>
          )}
        </Collection>
      </ListBox.Section>
    )}
  </ListBox>
);

interface ISearchStatusProps {
  status: ISearchStatus;
  /** Во время поиска показываем заглушки строк: три, пока пусто, и одну под уже найденным. */
  hasResults: boolean;
  onRetry: () => void;
}

/** Озвучивает ход поиска и итог; при ошибке источника даёт повторить запрос. */
const SearchStatusMessage = ({ status, hasResults, onRetry }: ISearchStatusProps) => (
  <>
    <div className={styles.status}>
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={cn(styles.statusText, status.tone === 'error' && styles.statusError)}
      >
        {status.text}
      </p>
      {status.canRetry && (
        // slot={null}: внутри ComboBox любая кнопка React Aria иначе станет кнопкой открытия списка
        <Button slot={null} className={cn(secondaryButtonClassName, styles.retry)} onPress={onRetry}>
          Повторить
        </Button>
      )}
    </div>
    {status.tone === 'loading' && (
      // Смысл уже озвучен текстом «Ищем…», поэтому сами заглушки скрыты от читалок экрана.
      // Часть источников ответила — добавляем одну строку-заглушку под найденным
      <div aria-hidden="true" className="px-1 pb-2">
        <Skeleton
          loading
          count={hasResults ? 1 : 3}
          containerClassName="gap-2"
          className="h-12 w-full rounded-(--sl-radius-control)"
        />
      </div>
    )}
  </>
);

/** Отправляет запрос по Enter, если человек ещё не выбрал конкретную находку стрелками. */
const DesktopSearchInput = ({ search }: { search: string }) => {
  const state = useContext(ComboBoxStateContext);
  const router = useTransitionRouter();
  return (
    <Input
      className={styles.input}
      placeholder={PLACEHOLDER}
      maxLength={GLOBAL_SEARCH_MAX_LENGTH}
      autoComplete="off"
      spellCheck={false}
      enterKeyHint="go"
      onClick={() => state?.open(null, 'manual')}
      onKeyDown={(event) => {
        if (
          event.key === 'Enter' &&
          !event.nativeEvent.isComposing &&
          !state?.selectionManager.focusedKey &&
          search.length >= GLOBAL_SEARCH_MIN_LENGTH
        ) {
          event.preventDefault();
          state?.close();
          router.push(getAllEventsHref(search));
        }
      }}
    />
  );
};

/**
 * Единый поиск по публичным мероприятиям, организациям и видам спорта.
 * От 768px — поле в шапке с выпадающим списком; на телефоне — кнопка, открывающая поиск на весь экран,
 * чтобы результаты не обрезались. Находки — только из ответов API; время встреч — в поясе браузера.
 */
export const GlobalSearch = ({ className }: IGlobalSearchProps) => {
  const [value, setValue] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const descriptionId = useId();
  const timeZone = useBrowserTimeZone();
  const router = useTransitionRouter();
  const { search, isSearchable, isDebouncing, events, organizations, sports } = useGlobalSearch(
    value,
    isDropdownOpen || isSheetOpen,
  );

  const sources: ISearchSources = {
    events: { data: events.data?.items, isPending: events.isPending, isError: events.isError },
    organizations: {
      data: organizations.data?.items,
      isPending: organizations.isPending,
      isError: organizations.isError,
    },
    sports: { data: sports.data, isPending: sports.isPending, isError: sports.isError },
  };
  const groups = isSearchable ? buildSearchGroups({ search, sources, timeZone }) : [];
  const status = getSearchStatus({
    search,
    isSearchable,
    isDebouncing,
    sources,
    resultCount: countSearchResults(groups),
  });
  const retry = () => {
    if (events.isError) void events.refetch();
    if (organizations.isError) void organizations.refetch();
    if (sports.isError) void sports.refetch();
  };

  return (
    <div className={cn(styles.root, className)}>
      <Button
        isIconOnly
        aria-label="Поиск по сайту"
        className={cn('sl-header-action sl-header-action--icon', styles.sheetTrigger)}
        onPress={() => setIsSheetOpen(true)}
      >
        <Magnifier width={24} height={24} aria-hidden="true" />
      </Button>
      <Modal.Root isOpen={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <Modal.Backdrop>
          <Modal.Container size="full" placement="top" className={styles.sheetContainer}>
            <Modal.Dialog aria-label="Поиск по сайту" className={styles.sheet}>
              <Modal.Header className={styles.sheetHeader}>
                <Modal.Heading className={styles.sheetTitle}>Поиск</Modal.Heading>
                <Modal.CloseTrigger aria-label="Закрыть поиск" className={styles.sheetClose} />
              </Modal.Header>
              <Autocomplete inputValue={value} onInputChange={setValue} disableAutoFocusFirst>
                <SearchField
                  autoFocus
                  aria-label={SEARCH_LABEL}
                  maxLength={GLOBAL_SEARCH_MAX_LENGTH}
                  className={styles.sheetField}
                  onSubmit={() => {
                    if (search.length < GLOBAL_SEARCH_MIN_LENGTH) return;
                    setIsSheetOpen(false);
                    router.push(getAllEventsHref(search));
                  }}
                >
                  <SearchField.Group className={styles.sheetFieldGroup}>
                    <SearchField.SearchIcon />
                    <SearchField.Input
                      className={styles.sheetInput}
                      placeholder={PLACEHOLDER}
                      autoComplete="off"
                      spellCheck={false}
                      enterKeyHint="search"
                    />
                    <SearchField.ClearButton aria-label="Очистить поиск" className={styles.sheetClear} />
                  </SearchField.Group>
                </SearchField>
                <SearchStatusMessage status={status} hasResults={countSearchResults(groups) > 0} onRetry={retry} />
                <Modal.Body className={styles.sheetBody}>
                  <SearchResults groups={groups} onNavigate={() => setIsSheetOpen(false)} />
                </Modal.Body>
              </Autocomplete>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>

      <ComboBox
        aria-label={SEARCH_LABEL}
        aria-describedby={descriptionId}
        className={styles.dropdown}
        inputValue={value}
        onInputChange={setValue}
        onOpenChange={setIsDropdownOpen}
        menuTrigger="focus"
        allowsCustomValue
        allowsEmptyCollection
        defaultFilter={() => true}
        value={null}
      >
        <div className={styles.field}>
          <Magnifier aria-hidden="true" width={20} height={20} className={styles.searchIcon} />
          <DesktopSearchInput search={search} />
          {value && (
            <Button
              slot={null}
              isIconOnly
              variant="ghost"
              aria-label="Очистить поиск"
              className={styles.clear}
              onPress={() => setValue('')}
              preventFocusOnPress
            >
              <Xmark width={18} height={18} aria-hidden="true" />
            </Button>
          )}
        </div>
        <span id={descriptionId} className="sr-only">
          Выбирайте результат стрелками и нажмите Enter. Enter без выбора откроет все мероприятия по запросу. Escape
          закрывает поиск.
        </span>
        <ComboBox.Popover placement="bottom end" offset={8} className={styles.popover}>
          <SearchStatusMessage status={status} hasResults={countSearchResults(groups) > 0} onRetry={retry} />
          <SearchResults groups={groups} />
        </ComboBox.Popover>
      </ComboBox>
    </div>
  );
};
