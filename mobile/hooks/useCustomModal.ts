/**
 * useCustomModal Hook
 * 
 * Provides an easy way to show custom modals throughout the app
 * as a replacement for Alert.alert
 */

import { useState, useCallback } from 'react';

export type ModalConfig = {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'default' | 'destructive';
  /** Show the LOGGED stamp + plate load hero (after a meal is saved) */
  celebrate?: { xp?: number };
  onConfirm?: () => void | Promise<void>;
  onCancel?: () => void;
};

export const useCustomModal = () => {
  const [visible, setVisible] = useState(false);
  const [config, setConfig] = useState<ModalConfig>({
    title: '',
    message: '',
    confirmText: 'OK',
    cancelText: 'Cancel',
    type: 'default',
  });

  const showModal = useCallback((modalConfig: ModalConfig) => {
    setConfig({
      confirmText: 'OK',
      cancelText: 'Cancel',
      type: 'default',
      ...modalConfig,
    });
    setVisible(true);
  }, []);

  const hideModal = useCallback(() => {
    setVisible(false);
  }, []);

  const handleConfirm = useCallback(async () => {
    hideModal();
    if (config.onConfirm) {
      await config.onConfirm();
    }
  }, [config.onConfirm, hideModal]);

  const handleCancel = useCallback(() => {
    hideModal();
    if (config.onCancel) {
      config.onCancel();
    }
  }, [config.onCancel, hideModal]);

  return {
    visible,
    config,
    showModal,
    hideModal,
    handleConfirm,
    handleCancel,
  };
};
