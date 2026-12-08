import React from 'react';
import { HospitalQrPosterGeneratorModal } from './HospitalQrPosterGeneratorModal.tsx';

interface QrModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QrModal: React.FC<QrModalProps> = ({ isOpen, onClose }) => {
  return <HospitalQrPosterGeneratorModal isOpen={isOpen} onClose={onClose} />;
};
