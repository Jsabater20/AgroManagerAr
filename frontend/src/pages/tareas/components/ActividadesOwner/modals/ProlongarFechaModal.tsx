// src/pages/Tareas/components/ActividadesOwner/modals/ProlongarFechaModal.tsx
import type { Actividad } from '../../../../../api/actividades.api';
import './modals.css';

interface ProlongarFechaModalProps {
  actividad: Pick<Actividad, 'id' | 'titulo'>;
  onClose: () => void;
}

export const ProlongarFechaModal = ({ onClose }: ProlongarFechaModalProps) => {
  return (
    <div className="modal-placeholder">
      <p>Modal de prolongar fecha - En desarrollo</p>
      <button onClick={onClose}>Cerrar</button>
    </div>
  );
};