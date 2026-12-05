import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { PROPERTY_TYPES } from '../../lib/format.js';
import { useUI } from '../../context/UIContext.jsx';
import ImageUploader from '../../components/ImageUploader.jsx';
import LocationPicker from '../../components/LocationPicker.jsx';
import Spinner from '../../components/Spinner.jsx';

const EMPTY = {
  title: '',
  description: '',
  propertyType: 'Apartment',
  rent: '',
  location: '',
  bedrooms: '1',
  bathrooms: '1',
  area: '',
  amenities: '',
  lat: null,
  lng: null,
};

export default function PropertyForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { toast, confirm } = useUI();
  const [form, setForm] = useState(EMPTY);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(editing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!editing) return;
    api
      .get(`/properties/${id}`)
      .then((p) => {
        setForm({
          title: p.title,
          description: p.description,
          propertyType: p.propertyType,
          rent: String(p.rent),
          location: p.location,
          bedrooms: String(p.bedrooms),
          bathrooms: String(p.bathrooms),
          area: String(p.area),
          amenities: (p.amenities || []).join(', '),
          lat: typeof p.lat === 'number' ? p.lat : null,
          lng: typeof p.lng === 'number' ? p.lng : null,
        });
        setImages(p.images || []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, editing]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const validate = () => {
    if (form.title.trim().length < 3) return 'Title must be at least 3 characters.';
    if (form.description.trim().length < 10) return 'Description must be at least 10 characters.';
    const rent = Number(form.rent);
    if (!form.rent || !Number.isFinite(rent) || rent <= 0) return 'Enter a valid monthly rent greater than 0.';
    if (form.location.trim().length < 2) return 'Location is required.';
    const beds = Number(form.bedrooms);
    const baths = Number(form.bathrooms);
    if (!Number.isInteger(beds) || beds < 0) return 'Bedrooms must be a whole number (0 or more).';
    if (!Number.isInteger(baths) || baths < 0) return 'Bathrooms must be a whole number (0 or more).';
    const area = Number(form.area);
    if (!form.area || !Number.isFinite(area) || area <= 0) return 'Enter a valid area in sq ft.';
    if (images.length < 1) return 'Please upload at least one photo.';
    return '';
  };

  const submit = async (e) => {
    e.preventDefault();
    const problem = validate();
    if (problem) return setError(problem);
    setError('');

    if (editing) {
      const ok = await confirm({
        title: 'Save changes?',
        message: 'Edited listings go back to “Pending” and are hidden from public search until an admin approves them again.',
        confirmText: 'Save & resubmit',
      });
      if (!ok) return;
    }

    setBusy(true);
    const payload = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      location: form.location.trim(),
      rent: Number(form.rent),
      bedrooms: Number(form.bedrooms),
      bathrooms: Number(form.bathrooms),
      area: Number(form.area),
      amenities: form.amenities.split(',').map((a) => a.trim()).filter(Boolean),
      lat: form.lat,
      lng: form.lng,
      images,
    };
    try {
      if (editing) await api.put(`/properties/${id}`, payload);
      else await api.post('/properties', payload);
      toast(editing ? 'Listing updated and sent for approval' : 'Listing submitted for admin approval');
      navigate('/owner/properties');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  if (loading) return <Spinner />;

  return (
    <div className="page container" style={{ maxWidth: 860 }}>
      <p><Link to="/owner/properties">← Back to my properties</Link></p>
      <div className="page-head">
        <div>
          <h1>{editing ? 'Edit listing' : 'Add a new listing'}</h1>
          <p>Photos upload securely to ImageKit. Your listing stays Pending until an admin approves it.</p>
        </div>
      </div>

      <form className="card stack" onSubmit={submit} noValidate>
        {error && <div className="form-error" role="alert">{error}</div>}

        <div className="field">
          <label htmlFor="title">Title</label>
          <input id="title" className="input" maxLength={120} placeholder="Bright 2-bed apartment near the park" value={form.title} onChange={set('title')} />
        </div>

        <div className="field">
          <label htmlFor="description">Description</label>
          <textarea id="description" className="input" rows={5} maxLength={3000} placeholder="Describe the property, neighbourhood and what's included…" value={form.description} onChange={set('description')} />
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="type">Property type</label>
            <select id="type" className="input" value={form.propertyType} onChange={set('propertyType')}>
              {PROPERTY_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="rent">Monthly rent (Rs.)</label>
            <input id="rent" className="input" type="number" min="1" step="any" placeholder="45000" value={form.rent} onChange={set('rent')} />
          </div>
          <div className="field">
            <label htmlFor="area">Area (sq ft)</label>
            <input id="area" className="input" type="number" min="1" step="any" placeholder="1100" value={form.area} onChange={set('area')} />
          </div>
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="location">Location</label>
            <input id="location" className="input" placeholder="Area, City" value={form.location} onChange={set('location')} />
          </div>
          <div className="field">
            <label htmlFor="beds">Bedrooms</label>
            <input id="beds" className="input" type="number" min="0" max="20" value={form.bedrooms} onChange={set('bedrooms')} />
          </div>
          <div className="field">
            <label htmlFor="baths">Bathrooms</label>
            <input id="baths" className="input" type="number" min="0" max="20" value={form.bathrooms} onChange={set('bathrooms')} />
          </div>
        </div>

        <div className="field">
          <label htmlFor="amenities">Amenities</label>
          <input id="amenities" className="input" placeholder="Parking, Generator backup, Balcony" value={form.amenities} onChange={set('amenities')} />
          <span className="hint">Separate with commas.</span>
        </div>

        <div className="field">
          <label>Map location</label>
          <LocationPicker
            lat={form.lat}
            lng={form.lng}
            query={form.location}
            onChange={({ lat, lng }) => setForm((f) => ({ ...f, lat, lng }))}
          />
        </div>

        <div className="field">
          <label>Photos</label>
          <ImageUploader images={images} onChange={setImages} max={8} />
        </div>

        <div className="row">
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Submit for approval'}</button>
          <Link to="/owner/properties" className="btn btn-ghost">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
