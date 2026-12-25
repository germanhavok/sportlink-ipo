'use client';

import { Modal } from '@heroui/react';
import type { ReactNode } from 'react';
import styles from './QuizFlowModal.module.css';

export interface IQuizFlowModalProps {
  onClose: () => void;
  children: ReactNode;
}

const TITLE = 'Подбор встреч';

/**
 * Полноэкранная модалка квиза: вопросы, шаги подбора и результат занимают весь экран, а главная остаётся под ней.
 * Закрывается крестиком или Escape; прогресс шагов каждый экран ставит сам сверху (`QuizFlowProgress`).
 */
export const QuizFlowModal = ({ onClose, children }: IQuizFlowModalProps) => (
  <Modal.Root isOpen onOpenChange={(open) => !open && onClose()}>
    <Modal.Backdrop isDismissable={false}>
      <Modal.Container size="full" placement="top" className={styles.container}>
        <Modal.Dialog aria-label={TITLE} className={styles.dialog}>
          <Modal.Header className={styles.header}>
            <Modal.Heading className={styles.title}>{TITLE}</Modal.Heading>
            <Modal.CloseTrigger aria-label="Закрыть подбор" className={styles.close} />
          </Modal.Header>
          <Modal.Body className={styles.body}>
            <div className={styles.content}>{children}</div>
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  </Modal.Root>
);
