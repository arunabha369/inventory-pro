import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Edit,
  Trash2,
  CheckCircle2,
  XCircle,
  Phone,
  Car as CarIcon,
  Calendar,
  Clock,
  User,
  Copy,
  ExternalLink,
  AlertCircle,
  Activity,
  FileText,
  UserCheck,
  RotateCcw
} from 'lucide-react';
import { appointmentService } from '../services/appointmentService';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { Appointment, AppointmentType, AppointmentStatus } from '../types';
import { localDateStr } from '../utils/date';

// --- Helpers ---
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const todayStr = () => localDateStr();

const getStatusStyle = (status: AppointmentStatus | 'overdue') => {
  switch (status) {
    case 'scheduled': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
    case 'completed': return 'bg-success/10 text-success border-success/20';
    case 'cancelled': return 'bg-danger/10 text-danger border-danger/20';
    case 'rescheduled': return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
    case 'overdue': return 'bg-red-900/30 text-red-400 border-red-500/30';
    default: return 'bg-slate-500/10 text-text-secondary border-border-custom';
  }
};

const getTypeStyle = (type: AppointmentType) => {
  switch (type) {
    case 'Test Drive': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
    case 'Delivery': return 'bg-success/10 text-success border-success/20';
    case 'Inspection': return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    case 'Service': return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
    case 'Meeting': return 'bg-slate-500/10 text-text-secondary border-border-custom';
    default: return 'bg-slate-500/10 text-text-secondary border-border-custom';
  }
};

const getActivityIcon = (action: string) => {
  switch (action) {
    case 'created': return '🟢';
    case 'completed': return '✅';
    case 'cancelled': return '❌';
    case 'rescheduled': return '🔄';
    case 'updated': return '✏️';
    default: return '📌';
  }
};

// --- Modals ---

const RescheduleModal: React.FC<{ appointment: Appointment; onClose: () => void; onDone: (a: Appointment) => void }> = ({ appointment, onClose, onDone }) => {
  const [date, setDate] = useState(appointment.date);
  const [time, setTime] = useState(appointment.time);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!date || !time) { toast.error('Date and time are required'); return; }
    setLoading(true);
    try {
      const updated = await appointmentService.reschedule(appointment.id, date, time, reason || undefined);
      toast.success('Appointment rescheduled!');
      onDone(updated);
    } catch (err: any) { toast.error(err.message || 'Failed to reschedule'); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md bg-card-bg border border-border-custom rounded-2xl shadow-xl overflow-hidden animate-scale-in">
        <div className="flex items-center gap-3 px-6 py-5 border-b border-border-custom">
          <div className="p-2 bg-orange-500/10 text-orange-400 rounded-lg"><RotateCcw className="h-5 w-5" /></div>
          <h3 className="text-base font-bold text-text-primary">Reschedule Appointment</h3>
        </div>
        <div className="px-6 py-5 space-y-4">
          <div className="p-3 bg-secondary-bg rounded-xl border border-border-custom text-xs text-text-secondary">
            Current: <span className="font-bold text-text-primary">{appointment.date}</span> at <span className="font-bold text-text-primary">{appointment.time}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">New Date</label>
              <input type="date" value={date} min={todayStr()} onChange={e => setDate(e.target.value)}
                className="w-full h-11 bg-secondary-bg border border-border-custom rounded-xl text-sm px-3 text-text-primary outline-none focus:border-primary-accent cursor-pointer" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">New Time</label>
              <input type="time" value={time} onChange={e => setTime(e.target.value)}
                className="w-full h-11 bg-secondary-bg border border-border-custom rounded-xl text-sm px-3 text-text-primary outline-none focus:border-primary-accent cursor-pointer" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Reason (optional)</label>
            <textarea rows={2} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Customer requested change…"
              className="w-full bg-secondary-bg border border-border-custom rounded-xl text-sm px-3 py-2.5 text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent resize-none" />
          </div>
        </div>
        <div className="px-6 py-4 bg-secondary-bg/40 border-t border-border-custom flex justify-end gap-3">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button variant="primary" size="sm" onClick={handleSubmit} isLoading={loading} leftIcon={<RotateCcw className="h-4 w-4" />}>Reschedule</Button>
        </div>
      </div>
    </div>
  );
};

const NoteModal: React.FC<{ title: string; placeholder: string; confirmLabel: string; variant: 'danger' | 'primary'; onClose: () => void; onConfirm: (note: string) => Promise<void> }> = ({ title, placeholder, confirmLabel, variant, onClose, onConfirm }) => {
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  const handleConfirm = async () => {
    setLoading(true);
    try { await onConfirm(note); } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md bg-card-bg border border-border-custom rounded-2xl shadow-xl overflow-hidden animate-scale-in">
        <div className="px-6 py-5 border-b border-border-custom">
          <h3 className="text-base font-bold text-text-primary">{title}</h3>
        </div>
        <div className="px-6 py-5">
          <textarea rows={3} value={note} onChange={e => setNote(e.target.value)} placeholder={placeholder}
            className="w-full bg-secondary-bg border border-border-custom rounded-xl text-sm px-4 py-3 text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent resize-none" />
        </div>
        <div className="px-6 py-4 border-t border-border-custom flex justify-end gap-3">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button variant={variant} size="sm" onClick={handleConfirm} isLoading={loading}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
};

// --- Main Component ---
export const AppointmentDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [showReschedule, setShowReschedule] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [showComplete, setShowComplete] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const { data: appointment, isLoading, isError, refetch } = useQuery<Appointment | undefined>({
    queryKey: ['appointment-detail', id],
    queryFn: () => appointmentService.get(id!),
    enabled: !!id,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['appointment-detail', id] });
    queryClient.invalidateQueries({ queryKey: ['appointments-list'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await appointmentService.delete(id!);
      toast.success('Appointment removed');
      navigate('/appointments');
    } catch { toast.error('Failed to remove appointment'); }
    finally { setIsDeleting(false); setShowDeleteConfirm(false); }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 bg-card-bg rounded-xl w-1/3" />
        <div className="h-56 bg-card-bg rounded-2xl" />
        <div className="grid grid-cols-3 gap-4">{[...Array(3)].map((_, i) => <div key={i} className="h-20 bg-card-bg rounded-xl" />)}</div>
      </div>
    );
  }

  if (isError || !appointment) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] text-center">
        <AlertCircle className="h-10 w-10 text-danger mb-3" />
        <h3 className="text-sm font-bold text-text-primary">Appointment not found</h3>
        <Button variant="secondary" size="sm" onClick={() => navigate('/appointments')} className="mt-4">Back to Appointments</Button>
      </div>
    );
  }

  const isOverdue = appointmentService.isOverdue(appointment);
  const displayStatus = isOverdue ? 'overdue' : appointment.status;
  const canAct = appointment.status === 'scheduled' || appointment.status === 'rescheduled';
  const sortedActivity = [...(appointment.activity || [])].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 border-b border-border-custom pb-5 flex-wrap">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/appointments')} className="p-2 text-text-secondary hover:text-text-primary hover:bg-card-bg rounded-xl transition-colors cursor-pointer">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-black text-text-primary tracking-tight">{appointment.appointment_type}</h1>
            <p className="text-xs text-text-secondary mt-0.5">Appointment ID: {appointment.id} · Created {formatDate(appointment.created_at)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="secondary" size="sm" leftIcon={<Edit className="h-4 w-4" />} onClick={() => navigate(`/appointments/edit/${appointment.id}`)}>Edit</Button>
          <Button variant="danger" size="sm" leftIcon={<Trash2 className="h-4 w-4" />} onClick={() => setShowDeleteConfirm(true)}>Delete</Button>
        </div>
      </div>

      {/* Summary Card */}
      <Card className="bg-card-bg border-border-custom overflow-hidden">
        <div className={`h-1.5 ${
          appointment.status === 'completed' ? 'bg-success' :
          appointment.status === 'cancelled' ? 'bg-danger' :
          appointment.status === 'rescheduled' ? 'bg-orange-500' :
          isOverdue ? 'bg-red-700' : 'bg-blue-500'}`} />
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-6">
            {/* Left: Type + Status */}
            <div className="flex items-start gap-4">
              <div className={`h-14 w-14 rounded-2xl flex items-center justify-center text-2xl shrink-0 ${
                appointment.appointment_type === 'Test Drive' ? 'bg-blue-500/10' :
                appointment.appointment_type === 'Delivery' ? 'bg-success/10' :
                appointment.appointment_type === 'Inspection' ? 'bg-amber-500/10' :
                appointment.appointment_type === 'Service' ? 'bg-purple-500/10' : 'bg-slate-500/10'
              }`}>
                {appointment.appointment_type === 'Test Drive' ? '🏎️' :
                 appointment.appointment_type === 'Delivery' ? '🤝' :
                 appointment.appointment_type === 'Inspection' ? '🔍' :
                 appointment.appointment_type === 'Service' ? '🔧' : '📋'}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full border ${getTypeStyle(appointment.appointment_type)}`}>
                    {appointment.appointment_type}
                  </span>
                  <span className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full border ${getStatusStyle(displayStatus)}`}>
                    {isOverdue ? 'Overdue' : appointment.status}
                  </span>
                </div>
                <div className="mt-3 space-y-1 text-sm">
                  <p className="flex items-center gap-2 font-bold text-text-primary">
                    <Calendar className="h-4 w-4 text-primary-accent shrink-0" />
                    {formatDate(appointment.date)}
                  </p>
                  <p className="flex items-center gap-2 text-text-secondary">
                    <Clock className="h-4 w-4 text-primary-accent shrink-0" />
                    {appointment.time} {appointment.estimated_duration && `· ${appointment.estimated_duration} min`}
                  </p>
                  {appointment.assigned_staff && (
                    <p className="flex items-center gap-2 text-text-secondary">
                      <UserCheck className="h-4 w-4 text-primary-accent shrink-0" />
                      {appointment.assigned_staff}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Client + Vehicle */}
            <div className="md:ml-auto grid grid-cols-1 gap-3 text-xs min-w-0">
              {/* Client */}
              <div className="flex items-center gap-3 p-3 bg-secondary-bg rounded-xl border border-border-custom">
                <User className="h-4 w-4 text-primary-accent shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] text-text-secondary mb-0.5">Client</p>
                  <p className="font-bold text-text-primary truncate">{appointment.client_name}</p>
                  {appointment.client_phone && <p className="text-[10px] text-text-secondary">{appointment.client_phone}</p>}
                </div>
              </div>

              {/* Vehicle */}
              {appointment.car_name && (
                <div className="flex items-center gap-3 p-3 bg-secondary-bg rounded-xl border border-border-custom">
                  <CarIcon className="h-4 w-4 text-primary-accent shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] text-text-secondary mb-0.5">Vehicle</p>
                    <p className="font-bold text-text-primary truncate">{appointment.car_name}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap gap-2 mt-5 pt-5 border-t border-border-custom">
            {appointment.client_phone && (
              <a href={`tel:${appointment.client_phone}`}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-success/20 bg-success/5 text-xs font-semibold text-success hover:bg-success/10 transition-all cursor-pointer">
                <Phone className="h-3.5 w-3.5" /> Call Client
              </a>
            )}
            {appointment.client_phone && (
              <button onClick={() => { navigator.clipboard.writeText(appointment.client_phone!); toast.success('Phone copied!'); }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-custom bg-primary-bg text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-primary-accent/40 transition-all cursor-pointer">
                <Copy className="h-3.5 w-3.5" /> Copy Number
              </button>
            )}
            {appointment.client_phone && (
              <button onClick={() => window.open(`https://wa.me/${appointment.client_phone!.replace(/\D/g, '')}`, '_blank')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/10 transition-all cursor-pointer">
                <ExternalLink className="h-3.5 w-3.5" /> WhatsApp
              </button>
            )}
            <button onClick={() => navigate(`/clients/view/${appointment.client_id}`)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-custom bg-primary-bg text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-primary-accent/40 transition-all cursor-pointer">
              <User className="h-3.5 w-3.5" /> Open Client
            </button>
            {appointment.car_id && (
              <button onClick={() => navigate(`/cars/view/${appointment.car_id}`)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-custom bg-primary-bg text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-primary-accent/40 transition-all cursor-pointer">
                <CarIcon className="h-3.5 w-3.5" /> Open Vehicle
              </button>
            )}

            {/* Status Actions */}
            {canAct && (
              <>
                <button onClick={() => setShowReschedule(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-orange-500/20 bg-orange-500/5 text-xs font-semibold text-orange-400 hover:bg-orange-500/10 transition-all cursor-pointer">
                  <RotateCcw className="h-3.5 w-3.5" /> Reschedule
                </button>
                <button onClick={() => setShowComplete(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-success/20 bg-success/5 text-xs font-semibold text-success hover:bg-success/10 transition-all cursor-pointer">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark Complete
                </button>
                <button onClick={() => setShowCancel(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-danger/20 bg-danger/5 text-xs font-semibold text-danger hover:bg-danger/10 transition-all cursor-pointer">
                  <XCircle className="h-3.5 w-3.5" /> Cancel
                </button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Notes */}
      {appointment.notes && (
        <Card className="bg-card-bg border-border-custom">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <FileText className="h-4 w-4 text-primary-accent" />
              <h3 className="text-sm font-bold text-text-primary">Notes</h3>
            </div>
            <p className="text-sm text-text-primary leading-relaxed whitespace-pre-wrap">{appointment.notes}</p>
          </CardContent>
        </Card>
      )}

      {/* Activity Timeline */}
      <Card className="bg-card-bg border-border-custom">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary-accent" />
            <h3 className="text-sm font-bold text-text-primary">Activity Timeline</h3>
            <span className="ml-auto text-[10px] font-bold text-text-secondary bg-secondary-bg border border-border-custom px-2 py-0.5 rounded-full">
              {sortedActivity.length} events
            </span>
          </div>

          {sortedActivity.length === 0 ? (
            <p className="text-xs text-text-secondary text-center py-6">No activity recorded yet.</p>
          ) : (
            <div className="relative space-y-0">
              <div className="absolute left-[19px] top-2 bottom-2 w-px bg-border-custom" />
              {sortedActivity.map(act => (
                <div key={act.id} className="flex gap-4 relative pb-5 last:pb-0">
                  <div className="relative z-10 h-10 w-10 shrink-0 rounded-full bg-secondary-bg border border-border-custom flex items-center justify-center text-base">
                    {getActivityIcon(act.action)}
                  </div>
                  <div className="flex-1 bg-secondary-bg border border-border-custom rounded-xl p-3.5">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[10px] font-bold text-text-secondary capitalize">{act.action.replace('_', ' ')} · {act.administrator}</span>
                      <span className="text-[9px] text-text-secondary shrink-0">{formatDateTime(act.timestamp)}</span>
                    </div>
                    {act.note && <p className="text-xs text-text-primary">{act.note}</p>}
                    {(act.previous_date || act.previous_time) && (
                      <p className="text-[10px] text-text-secondary mt-1.5">
                        Previously: {act.previous_date} at {act.previous_time}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modals */}
      {showReschedule && (
        <RescheduleModal appointment={appointment} onClose={() => setShowReschedule(false)} onDone={() => { invalidate(); setShowReschedule(false); refetch(); }} />
      )}
      {showComplete && (
        <NoteModal title="Mark as Complete" placeholder="Add completion notes (optional)…" confirmLabel="Mark Complete" variant="primary"
          onClose={() => setShowComplete(false)}
          onConfirm={async note => {
            await appointmentService.complete(appointment.id, note || undefined);
            toast.success('Appointment marked complete!');
            invalidate(); setShowComplete(false); refetch();
          }} />
      )}
      {showCancel && (
        <NoteModal title="Cancel Appointment" placeholder="Reason for cancellation (optional)…" confirmLabel="Cancel Appointment" variant="danger"
          onClose={() => setShowCancel(false)}
          onConfirm={async reason => {
            await appointmentService.cancel(appointment.id, reason || undefined);
            toast.success('Appointment cancelled');
            invalidate(); setShowCancel(false); refetch();
          }} />
      )}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete Appointment?"
        message="This appointment will be soft-deleted. It can be restored from the database."
        confirmText="Delete"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onClose={() => setShowDeleteConfirm(false)}
      />
    </div>
  );
};

export default AppointmentDetails;
