import { useContext } from 'react';
import { ReminderContext } from '../context/ReminderContext.jsx';

export function useReminders() {
  const ctx = useContext(ReminderContext);
  if (!ctx) throw new Error('useReminders must be used inside ReminderProvider');
  return ctx;
}
