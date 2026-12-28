// src/pages/Tareas/components/ActividadesOwner/modals/CambiarEstadoModal.tsx
import type { Actividad } from '../../../../../api/actividades.api';
import './modals.css';

interface CambiarEstadoModalProps {
  actividad: Pick<Actividad, 'id' | 'titulo'>;
  onClose: () => void;
}

export const CambiarEstadoModal = ({ onClose }: CambiarEstadoModalProps) => {
  return (
    <div className="modal-placeholder">
      <p>Modal de cambiar estado - En desarrollo</p>
      <button onClick={onClose}>Cerrar</button>
    </div>
  );
};