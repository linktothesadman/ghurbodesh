import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, X } from 'lucide-react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import { fmtDate } from '../utils';

function Field({ label, value, className = '' }) {
  return (
    <div className={className}>
      <div className="field-label">{label}</div>
      <div className="field-value">{value || '—'}</div>
    </div>
  );
}

function Photo({ src, alt }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return <div className="flex h-24 flex-1 items-center justify-center rounded-md bg-gradient-to-br from-brand-light to-[#cfe6db] text-[11px] text-brand/60">No photo</div>;
  }
  return <img src={src} alt={alt} onError={() => setBroken(true)} className="h-24 min-w-0 flex-1 rounded-md object-cover" />;
}

function LicenseDoc({ hotel, large = false }) {
  return (
    <div className={`rounded-md border border-line bg-white ${large ? 'p-8 text-sm' : 'p-4 text-xs'}`}>
      <div className="text-[9px] tracking-wider text-gray-500">BANGLADESH</div>
      <div className={`mt-1 border-b border-line pb-2 font-bold ${large ? 'text-2xl' : 'text-base'}`}>TRADE LICENSE</div>
      <div className="mt-3 text-[10px] text-gray-500">Business name</div>
      <div className="font-semibold">{hotel.hotel_name}</div>
      <div className="mt-3 text-[10px] text-gray-500">License holder</div>
      <div className="font-semibold">{hotel.owner_name}</div>
      <div className="mt-3 text-[11px] text-gray-500">{hotel.license_no}</div>
      <div className="text-[11px] text-gray-500">Valid until {fmtDate(hotel.license_valid_until, true)}</div>
      <div className="mt-3 text-[9px] tracking-wider text-gray-400">SAMPLE DOCUMENT</div>
    </div>
  );
}

export default function HotelDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [hotel, setHotel] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [licenseOpen, setLicenseOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    api(`/api/hotels/${id}`).then(setHotel).catch((e) => setError(e.message));
  }, [id]);

  async function approve() {
    setBusy(true);
    setError('');
    try {
      await api(`/api/hotels/${id}/approve`, { method: 'PUT' });
      navigate('/admin/applications', { state: { flash: `${hotel.hotel_name} was approved. The owner has been notified by email.` } });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  async function reject() {
    setBusy(true);
    setModalError('');
    try {
      await api(`/api/hotels/${id}/reject`, { method: 'PUT', body: { reason } });
      navigate('/admin/applications', { state: { flash: `${hotel.hotel_name} was rejected. The owner has been notified with your reason.` } });
    } catch (e) {
      setModalError(e.message);
      setBusy(false);
    }
  }

  if (error && !hotel) return <p className="text-sm text-danger">{error}</p>;
  if (!hotel) return <p className="text-sm text-gray-500">Loading…</p>;

  const photos = hotel.images.length ? hotel.images.slice(0, 2) : [null, null];

  return (
    <div className="max-w-[1000px]">
      <button className="btn-outline gap-2" onClick={() => navigate(-1)}><ArrowLeft size={13} /> Back to applications</button>

      <div className="mt-5 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{hotel.hotel_name}</h1>
          <p className="mt-1 text-xs text-gray-500">Application details</p>
        </div>
        <StatusBadge status={hotel.status} />
      </div>

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

      <div className="mt-6 grid grid-cols-[1fr_300px] items-start gap-5">
        <div className="space-y-5">
          <section className="card">
            <h2 className="text-sm font-semibold">Hotel information</h2>
            <div className="mt-4 grid grid-cols-3 gap-4">
              <Field label="Application ID" value={hotel.id} />
              <Field label="Location" value={hotel.location} />
              <Field label="Submitted on" value={fmtDate(hotel.submitted_on)} />
              <Field label="Address" value={hotel.address} className="col-span-3" />
            </div>
          </section>

          <section className="card">
            <h2 className="text-sm font-semibold">Owner &amp; contact</h2>
            <div className="mt-4 grid grid-cols-3 gap-4">
              <Field label="Owner name" value={hotel.owner_name} />
              <Field label="Phone number" value={hotel.phone} />
              <Field label="Email address" value={hotel.email} />
            </div>
          </section>

          <section className="card">
            <h2 className="text-sm font-semibold">Hotel images</h2>
            <p className="mb-3 mt-0.5 text-[11px] text-gray-500">Property exterior and guest room</p>
            <div className="flex gap-3">
              {photos.map((p, i) => <Photo key={i} src={p} alt={`${hotel.hotel_name} photo ${i + 1}`} />)}
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <section className="card">
            <h2 className="text-sm font-semibold">Trade license</h2>
            <p className="mb-3 mt-0.5 text-[11px] text-gray-500">Submitted document</p>
            <button className="block w-full text-left" onClick={() => setLicenseOpen(true)} title="Click to enlarge">
              <LicenseDoc hotel={hotel} />
            </button>
            <div className="mt-3 text-xs font-medium">{hotel.license_file || 'trade-license.pdf'}</div>
            <div className="text-[11px] text-gray-500">PDF document · 1 page</div>
            <button className="btn-outline mt-3 w-full" onClick={() => setLicenseOpen(true)}>View document</button>
          </section>

          <section className="card">
            <h2 className="text-sm font-semibold">Review this application</h2>
            {hotel.status === 'Pending' ? (
              <>
                <p className="mb-4 mt-0.5 text-[11px] text-gray-500">Check the details before making a decision.</p>
                <div className="flex gap-3">
                  <button className="btn-primary flex-1" disabled={busy} onClick={approve}>Approve</button>
                  <button className="btn-danger flex-1" disabled={busy}
                    onClick={() => { setReason(''); setModalError(''); setRejectOpen(true); }}>Reject</button>
                </div>
              </>
            ) : (
              <p className="mt-2 text-xs text-gray-600">
                This application was already <b>{hotel.status.toLowerCase()}</b>
                {hotel.decided_on ? ` on ${fmtDate(hotel.decided_on)}` : ''}.
                {hotel.reject_reason && <span className="mt-2 block text-gray-500">Reason: {hotel.reject_reason}</span>}
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Reject confirmation */}
      <Modal open={rejectOpen} onClose={() => !busy && setRejectOpen(false)}>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-danger-light text-danger"><X size={16} /></div>
        <h2 className="mt-4 text-xl font-semibold">Reject this application?</h2>
        <div className="mt-3 text-sm font-medium">Selected hotel application</div>
        <p className="mt-1 text-xs text-gray-500">{hotel.hotel_name} ({hotel.id}). The owner will be notified with the reason below.</p>
        <label className="mt-5 block text-xs font-semibold">Reason for rejection</label>
        <textarea
          rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Trade license is unclear. Please upload a readable copy."
          className="mt-2 w-full resize-none rounded-md border border-line bg-surface p-3 text-xs outline-none focus:border-brand"
        />
        <p className="mt-1 text-[10px] text-gray-500">The reason will be included in the owner's notification.</p>
        {modalError && <p className="mt-2 text-xs text-danger">{modalError}</p>}
        <div className="mt-4 flex justify-end gap-3">
          <button className="btn-outline min-w-[80px]" disabled={busy} onClick={() => setRejectOpen(false)}>Cancel</button>
          <button className="btn-danger min-w-[80px]" disabled={busy || !reason.trim()} onClick={reject}>Confirm</button>
        </div>
      </Modal>

      {/* License viewer */}
      <Modal open={licenseOpen} onClose={() => setLicenseOpen(false)} width="max-w-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Trade license — {hotel.hotel_name}</h2>
          <button onClick={() => setLicenseOpen(false)} aria-label="Close"><X size={16} /></button>
        </div>
        <LicenseDoc hotel={hotel} large />
      </Modal>
    </div>
  );
}
