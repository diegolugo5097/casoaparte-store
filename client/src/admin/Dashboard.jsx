import { Link } from 'react-router-dom';
import { useAdmin } from './AdminApp.jsx';
import { discountStatus } from './ProductsAdmin.jsx';

export default function Dashboard() {
  const { data } = useAdmin();
  const { products, categories, faqs } = data;

  const active = products.filter(p => p.active);
  const noImages = active.filter(p => !p.images.length);
  const noPrice = active.filter(p => !p.price);
  const noCategory = products.filter(p => !p.categoryId);
  const featured = active.filter(p => p.featured);
  const onSale = active.filter(p => discountStatus(p) === 'active');
  const expired = products.filter(p => discountStatus(p) === 'expired');

  const todos = [
    [noImages.length, 'productos activos sin fotos', 'productos'],
    [noPrice.length, 'productos activos sin precio (se muestran como "Consultar")', 'productos'],
    [noCategory.length, 'productos sin categoría', 'productos'],
    [categories.filter(c => !c.imageId).length, 'categorías sin imagen', 'categorias'],
    [expired.length, 'descuentos vencidos (ya no se muestran; puedes quitarlos o renovarlos)', 'productos']
  ].filter(([count]) => count > 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Resumen</h1>
          <p>Estado general de la tienda.</p>
        </div>
        <Link className="btn btn-primary" to="/admin/productos?nuevo=1">
          + Nuevo producto
        </Link>
      </div>

      <div className="stats">
        <div className="stat">
          <span>Productos activos</span>
          <strong>{active.length}</strong>
        </div>
        <div className="stat">
          <span>Destacados</span>
          <strong>{featured.length}</strong>
        </div>
        <div className="stat">
          <span>En oferta</span>
          <strong style={{ color: onSale.length ? 'var(--pink)' : undefined }}>{onSale.length}</strong>
        </div>
        <div className="stat">
          <span>Preguntas del bot</span>
          <strong>{faqs.filter(f => f.active).length}</strong>
        </div>
      </div>

      <div className="card">
        <h2>Pendientes</h2>
        <p className="hint">Cosas que conviene completar para que el catálogo se vea mejor.</p>
        {todos.length === 0 ? (
          <p style={{ color: 'var(--ok)', fontWeight: 700 }}>¡Todo al día! 🎉</p>
        ) : (
          <div className="todo-list">
            {todos.map(([count, label, to]) => (
              <Link key={label} className="todo-item" to={`/admin/${to}`} style={{ textDecoration: 'none' }}>
                <span className="badge warn">{count}</span>
                {label}
                <b>→</b>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <h2>Por categoría</h2>
        <p className="hint">Productos activos en cada categoría.</p>
        <div className="todo-list">
          {categories.map(c => (
            <div key={c.id} className="todo-item">
              {c.name}
              {!c.active && <span className="badge">Oculta</span>}
              <b>{c.productCount}</b>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
