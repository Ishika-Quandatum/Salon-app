// In your main index.js or App.js file
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import BookingApp from './BookingApp';
import AdminDashboard from './AdminDashboard';

import './index.css';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/book" element={<BookingApp />} />
        <Route path="/admin" element={<AdminDashboard />} />
        {/* Add other routes as needed */}
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
