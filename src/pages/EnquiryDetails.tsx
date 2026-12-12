import React, { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Phone,
  MessageSquare,
  User,
  Car as CarIcon,
  CheckCircle2,
  AlertCircle,
  Copy,
  ExternalLink,
  Trash2,
  UserPlus,
  CalendarPlus,
  RefreshCw,
  Clock,
  Briefcase
} from 'lucide-react';
import { enquiryService } from '../services/enquiryService';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import type { EnquiryStatus, EnquiryActivity } from '../types';

export const EnquiryDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isConverting, setIsConverting] = useState(false);

  // Fetch Enquiry Details
  const {
    data: enquiry,
    isLoading,
    isError,
    refetch
  } = useQuery({
    queryKey: ['enquiry-details', id],
    queryFn: () => enquiryService.get(id!),
    enabled: !!id
  });

  // Automatically mark as 'read' if it was 'new' when opening
  React.useEffect(() => {
    if (enquiry && enquiry.status === 'new') {
      enquiryService.updateStatus(enquiry.id, 'read').then(() => {
        refetch();
      }).catch(err => {
        console.warn('Failed to automatically mark enquiry as read', err);
      });
    }
  }, [enquiry, refetch]);

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  };

  const handleMarkResolved = async () => {
    if (!enquiry) return;
    try {
      await enquiryService.updateStatus(enquiry.id, 'resolved');
      toast.success('Enquiry marked as resolved');
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update status');
    }
  };

  const handleConvertToClient = async () => {
    if (!enquiry) return;
    setIsConverting(true);
    try {
      const res = await enquiryService.convertToClient(enquiry.id);
      if (res.alreadyExists) {
        toast.error('This customer already exists. Opening existing profile.');
        navigate(`/clients/view/${res.client.id}?warning=duplicate`);
      } else {
        toast.success(`Converted to Client Profile for ${res.client.first_name}!`);
        navigate(`/clients/view/${res.client.id}`);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to convert to client');
    } finally {
      setIsConverting(false);
    }
  };

  const handleCreateAppointment = async () => {
    if (!enquiry) return;
    
    // As per specifications, create appointment should prefill client details.
    // If not already converted, we convert it now to establish the client record first, 
    // ensuring the appointment strictly belongs to a client.
    try {
      const res = await enquiryService.convertToClient(enquiry.id);
      if (res.alreadyExists) {
        toast.success('Opening Appointment wizard with existing client.');
      } else {
        toast.success(`Client profile created for ${res.client.first_name}!`);
      }
      
      // Redirect to Appointment Wizard with prefilled client and vehicle parameters
      const carQuery = enquiry.vehicle_id ? `&carId=${enquiry.vehicle_id}` : '';
      navigate(`/appointments/add?clientId=${res.client.id}${carQuery}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to establish client record for appointment prefill');
    }
  };

  const handleDelete = async () => {
    if (!enquiry) return;
    setIsDeleting(true);
    try {
      await enquiryService.delete(enquiry.id);
      toast.success('Enquiry archived');
      navigate('/enquiries');
    } catch {
      toast.error('Failed to delete enquiry');
    } finally {
      setIsDeleting(false);
    }
  };

  // Status Badge Rendering Helper
  const getStatusBadge = (s: EnquiryStatus) => {
    const base = 'text-xs font-extrabold uppercase px-3 py-1 rounded-full border tracking-wide inline-flex items-center gap-1.5 select-none';
    switch (s) {
      case 'new':
        return <span className={`${base} bg-blue-500/10 text-blue-400 border-blue-500/20`}>● New</span>;
      case 'read':
        return <span className={`${base} bg-warning/10 text-warning border-warning/20`}>● Read</span>;
      case 'resolved':
        return <span className={`${base} bg-success/10 text-success border-success/20`}>✓ Resolved</span>;
      default:
        return <span className={`${base} bg-slate-500/10 text-text-secondary border-border-custom`}>{s}</span>;
    }
  };

  // Timeline Activity Icon Map
  const getTimelineIcon = (action: EnquiryActivity['action']) => {
    switch (action) {
      case 'created':
        return <div className="p-1.5 bg-blue-500/15 text-blue-400 rounded-lg"><MessageSquare className="h-4 w-4" /></div>;
      case 'read':
        return <div className="p-1.5 bg-warning/15 text-warning rounded-lg"><Clock className="h-4 w-4" /></div>;
      case 'resolved':
        return <div className="p-1.5 bg-success/15 text-success rounded-lg"><CheckCircle2 className="h-4 w-4" /></div>;
      case 'converted':
        return <div className="p-1.5 bg-purple-500/15 text-purple-400 rounded-lg"><UserPlus className="h-4 w-4" /></div>;
      case 'appointment_created':
        return <div className="p-1.5 bg-cyan-500/15 text-cyan-400 rounded-lg"><CalendarPlus className="h-4 w-4" /></div>;
      default:
        return <div className="p-1.5 bg-slate-500/15 text-slate-400 rounded-lg"><Clock className="h-4 w-4" /></div>;
    }
  };

  // Format activity action name
  const formatActionName = (act: EnquiryActivity['action']) => {
    switch (act) {
      case 'created': return 'Inquiry Created';
      case 'read': return 'Marked Read';
      case 'resolved': return 'Resolved';
      case 'converted': return 'Converted to Client';
      case 'appointment_created': return 'Appointment Scheduled';
      default: return act;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh] animate-pulse">
        <div className="text-center space-y-3">
          <div className="h-12 w-12 rounded-full bg-primary-accent/20 mx-auto" />
          <p className="text-text-secondary text-sm">Loading enquiry profile…</p>
        </div>
      </div>
    );
  }

  if (isError || !enquiry) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center text-center p-6 bg-card-bg/40 border border-border-custom rounded-2xl max-w-lg mx-auto">
        <AlertCircle className="h-10 w-10 text-danger mb-4" />
        <h3 className="text-base font-bold text-text-primary">Enquiry Sync Failure</h3>
        <p className="text-xs text-text-secondary max-w-sm mt-2 leading-relaxed">
          We encountered an error loading this enquiry record from database tables. Please check connection configurations.
        </p>
        <Button variant="secondary" size="sm" onClick={() => refetch()} className="mt-5 flex items-center gap-2">
          <RefreshCw className="h-4 w-4" /> Retry
        </Button>
      </div>
    );
  }

  // Pre-generate WhatsApp Link
  const enqName = enquiry.name || (enquiry as any).client_name || 'Customer';
  const enqPhone = enquiry.phone || (enquiry as any).client_phone || '';
  const enqEmail = enquiry.email || (enquiry as any).client_email || '';

  const encodedGreeting = encodeURIComponent(
    `Hello ${enqName}, thank you for contacting our dealership regarding the ${enquiry.vehicle_name || 'electric auto'}. We received your inquiry and would be happy to discuss.`
  );
  const whatsAppUrl = `https://wa.me/${enqPhone.replace(/\D/g, '')}?text=${encodedGreeting}`;

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header breadcrumb & navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-custom pb-5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/enquiries')}
            className="p-2 text-text-secondary hover:text-text-primary hover:bg-card-bg rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-text-primary tracking-tight">Enquiry Profile</h1>
              {getStatusBadge(enquiry.status)}
            </div>
            <p className="text-xs text-text-secondary mt-0.5">Submitted on {new Date(enquiry.created_at).toLocaleString('en-IN')}</p>
          </div>
        </div>
        <div>
          <Button
            variant="danger"
            size="sm"
            leftIcon={<Trash2 className="h-4 w-4" />}
            onClick={() => setDeleteConfirmOpen(true)}
          >
            Delete Enquiry
          </Button>
        </div>
      </div>

      {/* Main Split Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left column - Customer details & Original message */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Customer Information Card */}
          <Card>
            <CardHeader className="border-b border-border-custom py-4">
              <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary flex items-center gap-2">
                <User className="h-4 w-4 text-primary-accent" /> Customer Information
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <p className="text-text-secondary mb-1">Full Name</p>
                <p className="font-bold text-text-primary text-sm">{enqName}</p>
              </div>
              <div>
                <p className="text-text-secondary mb-1">Phone Number</p>
                <p className="font-bold text-text-primary text-sm font-mono">{enqPhone}</p>
              </div>
              <div>
                <p className="text-text-secondary mb-1">Email Address</p>
                <p className="font-bold text-text-primary text-sm">{enqEmail}</p>
              </div>
              <div className="sm:col-span-3 border-t border-border-custom pt-3 mt-1">
                <p className="text-text-secondary mb-1">Preferred Contact Method</p>
                <p className="font-semibold text-text-primary flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-success" /> Phone & WhatsApp
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Message Content */}
          <Card>
            <CardHeader className="border-b border-border-custom py-4">
              <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-primary-accent" /> Enquiry Message
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              <p className="text-xs text-text-primary leading-relaxed bg-secondary-bg/50 border border-border-custom p-4 rounded-xl font-medium white-space-pre-wrap whitespace-pre-wrap">
                {enquiry.message}
              </p>
            </CardContent>
          </Card>

          {/* Timeline Tracking activity log */}
          <Card>
            <CardHeader className="border-b border-border-custom py-4">
              <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary-accent" /> Enquiry Lifecycle Timeline
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              {enquiry.activity && enquiry.activity.length === 0 ? (
                <p className="text-xs text-text-secondary text-center py-4">No activity logged.</p>
              ) : (
                <div className="relative border-l border-border-custom ml-4 pl-6 space-y-6">
                  {enquiry.activity?.map((act, index) => (
                    <div key={act.id || index} className="relative flex items-start gap-4">
                      {/* Anchor Dot */}
                      <span className="absolute -left-[37px] top-0 bg-card-bg rounded-full p-0.5 border border-border-custom">
                        {getTimelineIcon(act.action)}
                      </span>
                      <div className="space-y-0.5 text-xs">
                        <p className="font-bold text-text-primary">{formatActionName(act.action)}</p>
                        {act.note && <p className="text-text-secondary text-[11px] font-medium leading-relaxed">{act.note}</p>}
                        <div className="flex items-center gap-2 text-[9px] text-text-secondary font-mono mt-1">
                          <span>by {act.administrator}</span>
                          <span>•</span>
                          <span>{new Date(act.timestamp).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

        </div>

        {/* Right column - Vehicle Information & Actions Panel */}
        <div className="space-y-6">
          
          {/* Interested Vehicle Information Card */}
          <Card>
            <CardHeader className="border-b border-border-custom py-4">
              <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary flex items-center gap-2">
                <CarIcon className="h-4 w-4 text-primary-accent" /> Interested Vehicle
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              {enquiry.vehicle_id ? (
                <div className="space-y-4">
                  {enquiry.vehicle_thumbnail && (
                    <div className="aspect-video w-full rounded-xl overflow-hidden border border-border-custom bg-secondary-bg">
                      <img src={enquiry.vehicle_thumbnail} alt={enquiry.vehicle_name} className="h-full w-full object-cover" />
                    </div>
                  )}
                  <div className="space-y-1 text-xs">
                    <h4 className="font-bold text-text-primary text-sm">{enquiry.vehicle_name}</h4>
                    <p className="text-text-secondary">Reference Code: {enquiry.vehicle_id.substring(0, 8)}...</p>
                  </div>
                  <Link
                    to={`/cars/view/${enquiry.vehicle_id}`}
                    className="w-full h-9 flex items-center justify-center gap-2 border border-border-custom hover:border-primary-accent hover:bg-primary-accent/[0.03] text-xs font-bold text-text-primary rounded-xl transition-all select-none"
                  >
                    View Vehicle details <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="text-center py-6 space-y-2">
                  <CarIcon className="h-8 w-8 text-text-secondary opacity-40 mx-auto" />
                  <p className="text-xs font-bold text-text-secondary">General Dealership Inquiry</p>
                  <p className="text-[10px] text-text-secondary max-w-[180px] mx-auto leading-normal">No specific electric auto from inventory is linked to this enquiry.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Actions Panel */}
          <Card>
            <CardHeader className="border-b border-border-custom py-4">
              <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-primary-accent" /> Quick Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-2.5">
              
              {/* Communication Links */}
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={`tel:${enquiry.phone}`}
                  className="h-10 flex items-center justify-center gap-2 bg-secondary-bg border border-border-custom hover:border-success/40 hover:bg-success/5 text-xs font-bold text-text-primary rounded-xl transition-all"
                >
                  <Phone className="h-3.5 w-3.5 text-success" /> Call Client
                </a>
                <a
                  href={whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 flex items-center justify-center gap-2 bg-secondary-bg border border-border-custom hover:border-success/40 hover:bg-success/5 text-xs font-bold text-text-primary rounded-xl transition-all"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-success" /> WhatsApp
                </a>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleCopyText(enquiry.phone, 'Phone')}
                  className="h-10 flex items-center justify-center gap-2 bg-secondary-bg border border-border-custom hover:border-primary-accent/40 hover:bg-primary-bg rounded-xl text-xs font-semibold text-text-secondary transition-all cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Phone
                </button>
                <button
                  onClick={() => handleCopyText(enquiry.email, 'Email')}
                  className="h-10 flex items-center justify-center gap-2 bg-secondary-bg border border-border-custom hover:border-primary-accent/40 hover:bg-primary-bg rounded-xl text-xs font-semibold text-text-secondary transition-all cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Email
                </button>
              </div>

              <hr className="border-border-custom border-dashed my-2" />

              {/* Conversion Buttons */}
              {enquiry.status !== 'resolved' ? (
                <>
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full text-xs h-10 rounded-xl"
                    leftIcon={<UserPlus className="h-4 w-4" />}
                    onClick={handleConvertToClient}
                    isLoading={isConverting}
                  >
                    Convert to Client
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full text-xs h-10 rounded-xl border border-border-custom hover:border-primary-accent"
                    leftIcon={<CalendarPlus className="h-4 w-4" />}
                    onClick={handleCreateAppointment}
                  >
                    Create Appointment
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full text-xs h-10 rounded-xl text-success hover:bg-success/5 border border-border-custom hover:border-success/40"
                    leftIcon={<CheckCircle2 className="h-4 w-4" />}
                    onClick={handleMarkResolved}
                  >
                    Mark Resolved
                  </Button>
                </>
              ) : enquiry.converted_client_id ? (
                <div className="space-y-2">
                  <p className="text-[10px] text-text-secondary font-bold uppercase tracking-wider text-center">Converted Customer</p>
                  <Link
                    to={`/clients/view/${enquiry.converted_client_id}`}
                    className="w-full h-10 flex items-center justify-center gap-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border border-purple-500/20 hover:border-purple-500/40 text-xs font-bold rounded-xl transition-all"
                  >
                    Open Converted Client Profile <User className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <div className="p-3 bg-secondary-bg border border-border-custom rounded-xl text-center">
                  <p className="text-[11px] text-text-secondary font-semibold">Inquiry Resolved</p>
                  <p className="text-[9px] text-text-secondary mt-0.5 leading-relaxed">This inquiry lifecycle is complete and marked resolved.</p>
                </div>
              )}

            </CardContent>
          </Card>

        </div>

      </div>

      {/* Confirmation Soft Delete Modal */}
      {deleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm bg-card-bg border border-border-custom rounded-2xl shadow-xl p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-danger/10 text-danger rounded-xl">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-text-primary">Delete Enquiry?</h3>
                <p className="text-xs text-text-secondary mt-0.5">This action uses soft deletion and is reversible.</p>
              </div>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              Are you sure you want to delete this customer enquiry from your active databases?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteConfirmOpen(false)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleDelete}
                isLoading={isDeleting}
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default EnquiryDetails;
