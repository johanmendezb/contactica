import Link from 'next/link';

export default function NotFound() {
  return (
    <section>
      <h1>Página no encontrada</h1>
      <p>La página que buscas no existe o fue movida.</p>
      <Link className="btn" href="/">Volver al inicio</Link>
    </section>
  );
}
