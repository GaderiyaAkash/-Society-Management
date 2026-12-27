import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { publicAPI, formatDate } from '../../services/api';
import './HomePage.css';

const HomePage = () => {
  const [society, setSociety] = useState(null);
  const [committee, setCommittee] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [infoRes, committeeRes, annRes, evRes] = await Promise.allSettled([
          publicAPI.getSocietyInfo(),
          publicAPI.getCommittee(),
          publicAPI.getAnnouncements(),
          publicAPI.getEvents(),
        ]);

        if (infoRes.status === 'fulfilled') setSociety(infoRes.value.data.society);
        if (committeeRes.status === 'fulfilled') setCommittee(committeeRes.value.data.committee || []);
        if (annRes.status === 'fulfilled') setAnnouncements(annRes.value.data.announcements || []);
        if (evRes.status === 'fulfilled') setEvents(evRes.value.data.events || []);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div className="spinner" />;

  return (
    <div className="home-page">
      {/* Hero */}
      <section className="hero">
        <div className="container">
          <img src="/logo.svg" alt="Samaj Society Logo" className="hero-logo" />
          <h1>{society?.name || 'Samaj Society'}</h1>
          {society?.name_hi && <p className="hero-subtitle">{society.name_hi}</p>}
          {society?.name_gu && <p className="hero-subtitle">{society.name_gu}</p>}
          <div className="hero-actions">
            <Link to="/login" className="btn btn-primary btn-lg">Admin Login</Link>
          </div>
        </div>
      </section>

      {/* Contact strip */}
      {society && (society.address || society.contact_number || society.email) && (
        <section className="contact-strip">
          <div className="container contact-grid">
            {society.address && <p>📍 {society.address}</p>}
            {society.contact_number && <p>📞 {society.contact_number}</p>}
            {society.email && <p>✉️ {society.email}</p>}
          </div>
        </section>
      )}

      {/* Announcements */}
      {announcements.length > 0 && (
        <section className="section">
          <div className="container">
            <h2>📢 Announcements</h2>
            <div className="announcement-list">
              {announcements.map((a, i) => (
                <div key={i} className="card announcement-card">
                  <div className="announcement-header">
                    <h3>{a.title}</h3>
                    <span className="announcement-date">{formatDate(a.announcement_date)}</span>
                  </div>
                  <p>{a.content}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Events */}
      {events.length > 0 && (
        <section className="section section-alt">
          <div className="container">
            <h2>📅 Upcoming Events</h2>
            <div className="event-list">
              {events.map((e, i) => (
                <div key={i} className="card event-card">
                  <h3>{e.event_name}</h3>
                  <p className="event-meta">
                    📅 {formatDate(e.event_date)}
                    {e.event_time && ` · ${e.event_time}`}
                    {e.venue && ` · 📍 ${e.venue}`}
                  </p>
                  {e.description && <p>{e.description}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Committee */}
      {committee.length > 0 && (
        <section className="section">
          <div className="container">
            <h2>👥 Committee Members</h2>
            <div className="committee-grid">
              {committee.map((m, i) => (
                <div key={i} className="card committee-card text-center">
                  {m.photo_path ? (
                    <img src={m.photo_path} alt={m.full_name} className="committee-photo" />
                  ) : (
                    <div className="committee-photo committee-photo-placeholder">👤</div>
                  )}
                  <h4>{m.full_name}</h4>
                  <p className="committee-position">{m.position}</p>
                  {m.mobile && <p className="text-muted">{m.mobile}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="home-footer">
        <div className="container text-center">
          <p>{society?.name || 'Samaj Society'} — Managed with care</p>
          <Link to="/login">Admin Login →</Link>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
