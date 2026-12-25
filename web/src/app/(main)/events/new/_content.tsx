import { CreateEventGate } from '@/widgets/event-wizard';

const NewEventPageContent = () => {
  return (
    <main className="sl-page sl-create-layout">
      <div className="min-w-0">
        <CreateEventGate />
      </div>
      <aside className="sl-create-aside">
        <h2>Соберите своих</h2>
        <p>Выберите спорт, время и место. Расскажите, как к вам присоединиться.</p>
        <p>Перед публикацией проверьте все условия встречи в последнем шаге.</p>
      </aside>
    </main>
  );
};

export default NewEventPageContent;
