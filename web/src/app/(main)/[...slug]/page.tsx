import { notFound } from 'next/navigation';

/**
 * Любой адрес, которого нет в приложении, попадает сюда и отдаёт 404 уже внутри основного макета:
 * с шапкой и подвалом сайта, а не на голом корневом `not-found`.
 */
const UnknownPage = () => notFound();

export default UnknownPage;
