'use client';

import { getApiErrorMessage } from '@/shared/api/errors';
import { createPost, socialKeys } from '@/shared/api/social';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button, Label, TextArea, TextField } from '@heroui/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import { useEffect, useId, useRef, useState } from 'react';
import { compressPostPhoto } from '../model/compressPhoto';
import { MAX_POST_TEXT, validatePost } from '../model/postRules';

export const PostComposer = () => {
  const queryClient = useQueryClient();
  const inputId = useId();
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<string>();
  const [processing, setProcessing] = useState(false);
  const [localError, setLocalError] = useState<string>();
  const [published, setPublished] = useState(false);
  const selection = useRef(0);
  useEffect(
    () => () => {
      selection.current++;
    },
    [],
  );
  const mutation = useMutation({
    mutationFn: createPost,
    onSuccess: async () => {
      setText('');
      setPhoto(undefined);
      setPublished(true);
      await queryClient.invalidateQueries({ queryKey: socialKeys.all });
    },
  });
  const selectPhoto = async (file: File | undefined) => {
    if (!file) return;
    const version = ++selection.current;
    setProcessing(true);
    setLocalError(undefined);
    setPublished(false);
    try {
      const compressed = await compressPostPhoto(file);
      if (version === selection.current) setPhoto(compressed);
    } catch (error) {
      if (version === selection.current)
        setLocalError(error instanceof Error ? error.message : 'Не удалось подготовить фото.');
    } finally {
      if (version === selection.current) setProcessing(false);
    }
  };
  const submit = () => {
    if (processing || mutation.isPending) return;
    const error = validatePost(text, photo);
    setLocalError(error ?? undefined);
    setPublished(false);
    if (error) return;
    mutation.mutate({ text: text.trim(), ...(photo ? { photoBase64: photo } : {}) });
  };
  return (
    <section className="sl-panel flex min-w-0 flex-col gap-4 p-4 tablet-sm:p-6" aria-label="Новый пост">
      <h3 className="text-xl font-semibold">Поделитесь новостями</h3>
      <p className="text-base text-zinc-600">
        Пост и фото увидят все, включая гостей. Вашим подписчикам придёт уведомление.
      </p>
      <form
        className="flex min-w-0 flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <TextField
          value={text}
          onChange={(value) => {
            setText(value);
            setPublished(false);
          }}
          isDisabled={mutation.isPending}
          maxLength={MAX_POST_TEXT}
        >
          <Label>Текст поста</Label>
          <TextArea
            rows={4}
            placeholder="Расскажите о встрече или поделитесь впечатлениями"
            className="w-full min-w-0 text-lg"
          />
        </TextField>
        <p className="text-sm text-zinc-600">
          {text.length} из {MAX_POST_TEXT} символов. Можно отправить только фото.
        </p>
        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor={inputId} className="text-base font-semibold">
            Одно фото (необязательно)
          </label>
          <input
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={mutation.isPending}
            className="block min-h-13 w-full min-w-0 rounded-xl border border-zinc-300 p-2 text-base file:mr-2 file:min-h-11 file:rounded-lg file:border-0 file:bg-zinc-100 file:px-3"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void selectPhoto(file);
            }}
          />
          <p className="text-base text-zinc-600">
            JPEG, PNG или WebP до 20 МБ. Перед публикацией уменьшим фото до 1 МБ.
          </p>
        </div>
        {processing && (
          <div role="status" aria-busy="true" aria-label="Подготавливаем фото" className="flex min-w-0 flex-col gap-3">
            {/* Место под превью и кнопку «Убрать фото», чтобы форма не прыгала, когда фото сожмётся */}
            <Skeleton loading containerClassName="max-w-sm" className="h-48 w-full rounded-xl" />
            <Skeleton loading containerClassName="w-40 max-w-full" className="h-13 rounded-[15px]" />
            <span className="sr-only">Подготавливаем фото…</span>
          </div>
        )}
        {photo && (
          <div className="flex min-w-0 flex-col items-start gap-3">
            {/* Локальное сжатое превью (data:) не отправляется в оптимизатор; размеры заранее неизвестны */}
            <Image
              src={`data:image/jpeg;base64,${photo}`}
              alt="Предпросмотр выбранного фото"
              width={0}
              height={0}
              unoptimized
              className="h-auto max-h-72 w-auto max-w-full rounded-xl object-contain"
            />
            <Button
              type="button"
              className={secondaryButtonClassName}
              isDisabled={mutation.isPending}
              onPress={() => {
                selection.current++;
                setPhoto(undefined);
                setProcessing(false);
              }}
            >
              Убрать фото
            </Button>
          </div>
        )}
        {(localError || mutation.error) && <ErrorAlert message={localError ?? getApiErrorMessage(mutation.error)} />}
        {published && (
          <p role="status" className="text-base font-semibold">
            Пост опубликован.
          </p>
        )}
        <Button type="submit" className={primaryButtonClassName} isDisabled={processing} isPending={mutation.isPending}>
          {mutation.isPending ? 'Публикуем…' : 'Опубликовать'}
        </Button>
      </form>
    </section>
  );
};
