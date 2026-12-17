import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui';

export default function NotFoundPage() {
  return (
    <EmptyState icon="🤷" title="Page not found">
      <Link to="/" className="btn btn--ghost">
        Back to venues
      </Link>
    </EmptyState>
  );
}
