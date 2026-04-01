import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './CustomersCRM.css';

const API_BASE_URL = 'https://api.tyds.in';

function CustomersCRM({ salonId, sessionToken }) {
  const [customers, setCustomers] = useState([]);
  const [customerBookings, setCustomerBookings] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
const [showImportModal, setShowImportModal] = useState(false);
const [csvFile, setCsvFile] = useState(null);
  // Fetch all customers for the salon
  const fetchCustomers = async () => {
    try {
      setLoading(true);
      setError('');
      
    const response = await axios.get(
  `${API_BASE_URL}/bookings/salon/${encodeURIComponent(salonId)}`,
  {
    headers: { Authorization: `Bearer ${sessionToken}` }
  }
);


const customerMap = {};

// ✅ sort using date + time (IMPORTANT)
response.data
  .sort((a, b) => {
    const dateA = new Date(`${a.date} ${a.time}`);
    const dateB = new Date(`${b.date} ${b.time}`);
    return dateA - dateB; // oldest first
  })
  .forEach((b) => {
    const phone = b.phone;

    if (!customerMap[phone]) {
      customerMap[phone] = {
        id: phone,
        name: b.name || "No Name", // first booking name
        phonenumber: b.phone,
        created_at: b.createdAt || b.date,
      };
    }
  });

setCustomers(Object.values(customerMap));
     
    } catch (error) {
      console.error('Error fetching customers:', error);
      if (error.response && error.response.status === 401) {
        setError('Authentication required. Please log in again.');
      } else {
        setError('Failed to fetch customers');
      }
    } finally {
      setLoading(false);
    }
  };

  // Fetch bookings for a specific customer
  const fetchCustomerBookings = async (customerPhone) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/bookings?phone=${customerPhone}&salonId=${salonId}`, {
        headers: { 'Authorization': `Bearer ${sessionToken}` }
      });
      
      setCustomerBookings(prev => ({
        ...prev,
        [customerPhone]: response.data
      }));
    } catch (error) {
      console.error('Error fetching customer bookings:', error);
    }
  };

  // Fetch all customer bookings on component mount
  const fetchAllCustomerBookings = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/bookings/salon/${salonId}`, {
        headers: { 'Authorization': `Bearer ${sessionToken}` }
      });
      
      // Group bookings by customer phone
      const bookingsByCustomer = {};
      response.data.forEach(booking => {
        const phone = booking.phone;
        if (!bookingsByCustomer[phone]) {
          bookingsByCustomer[phone] = [];
        }
        bookingsByCustomer[phone].push(booking);
      });
      
      setCustomerBookings(bookingsByCustomer);
    } catch (error) {
      console.error('Error fetching all bookings:', error);
    }
  };

  useEffect(() => {
    if (salonId && sessionToken) {
      fetchCustomers();
      fetchAllCustomerBookings();
    }
  }, [salonId, sessionToken]);

  const filteredCustomers = customers.filter(customer => 
    customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    customer.phonenumber.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleCustomerSelect = (customer) => {
    setSelectedCustomer(customer);
    if (!customerBookings[customer.phonenumber]) {
      fetchCustomerBookings(customer.phonenumber);
    }
  };

  const getCustomerBookingStats = (customerPhone) => {
    const bookings = customerBookings[customerPhone] || [];
    const totalBookings = bookings.length;
    const completedBookings = bookings.filter(b => b.status === 'completed').length;
    const upcomingBookings = bookings.filter(b => 
      new Date(b.date) >= new Date() && b.status !== 'cancelled'
    ).length;
    
    return { totalBookings, completedBookings, upcomingBookings };
  };
  const downloadTemplate = () => {
  const csv = `name,phone,customer_since,service,date,time,status
Saha,9342523162,2024-01-01,facial,2026-04-01,11:30,completed`;

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = 'crm_template.csv';
  a.click();
};

const handleImport = async () => {
  // ✅ 1. Check file selected
  if (!csvFile) {
    alert("Please select a file");
    return;
  }

  // ✅ 2. File size validation (PUT HERE)
  if (csvFile.size > 5 * 1024 * 1024) {
    alert("File too large (Max 5MB)");
    return;
  }

  // ✅ 3. Create form data
  const formData = new FormData();
  formData.append("file", csvFile);

  try {
    const res = await axios.post(
      `${API_BASE_URL}/auth/customers/upload`,
      formData,
      {
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          "Content-Type": "multipart/form-data"
        }
      }
    );

    alert("✅ Import successful");

    // ✅ Reset file after upload (important)
    setCsvFile(null);

    // ✅ Close modal
    setShowImportModal(false);

    // ✅ Refresh CRM
    fetchCustomers();

  } catch (err) {
  console.error("FULL ERROR:", err.response?.data || err);
  alert(err.response?.data?.error || "Import failed");
}
};
  if (loading) {
    return (
      <div className="customers-crm">
        <div className="loading-message">
          <p>Loading customers...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="customers-crm">
      <div className="crm-header">
        <h2>Customer Relationship Management</h2>
        <div className="crm-actions">
          <button onClick={() => setShowImportModal(true)} className="import-btn">
  📥 Import Customers
</button>
          <div className="search-box">
            <input
              type="text"
              placeholder="Search customers by name or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <button onClick={fetchCustomers} className="refresh-button">
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="crm-content">
        <div className="customers-list">
          <h3>Customers ({filteredCustomers.length})</h3>
          {showImportModal && (
  <div className="modal-overlay">
    <div className="modal-box">

      <div className="modal-header">
        <h3>Import Leads from CSV</h3>
        <button onClick={() => setShowImportModal(false)}>✖</button>
      </div>

      <p>Upload a CSV file to bulk-add new leads.</p>

      <div className="upload-box">
        <input
          type="file"
          accept=".csv"
          onChange={(e) => setCsvFile(e.target.files[0])}
        />
        <p>Click to upload or drag and drop</p>
        <small>CSV (max. 5MB)</small>
      </div>

      <button onClick={downloadTemplate} className="template-btn">
        📄 Download CSV Template
      </button>

      <div className="modal-actions">
        <button onClick={() => setShowImportModal(false)}>
          Cancel
        </button>

        <button onClick={handleImport} className="import-btn">
          Import Leads
        </button>
      </div>

    </div>
  </div>
)}
          <div className="customers-grid">
            {filteredCustomers.map(customer => {
              const stats = getCustomerBookingStats(customer.phonenumber);
              return (
                <div 
                  key={customer.id} 
                  className={`customer-card ${selectedCustomer?.id === customer.id ? 'selected' : ''}`}
                  onClick={() => handleCustomerSelect(customer)}
                >
                  <div className="customer-info">
                    <h4>{customer.name}</h4>
                    <p className="phone">{customer.phonenumber}</p>
                    {customer.phone2 && customer.phone2 !== 'Not provided' && (
                      <p className="phone2">Alt: {customer.phone2}</p>
                    )}
                    {customer.address && customer.address !== 'Not provided' && (
                      <p className="address">{customer.address}</p>
                    )}
                  </div>
                  <div className="customer-stats">
                    <div className="stat">
                      <span className="stat-number">{stats.totalBookings}</span>
                      <span className="stat-label">Total</span>
                    </div>
                    <div className="stat">
                      <span className="stat-number">{stats.completedBookings}</span>
                      <span className="stat-label">Completed</span>
                    </div>
                    <div className="stat">
                      <span className="stat-number">{stats.upcomingBookings}</span>
                      <span className="stat-label">Upcoming</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          
          {filteredCustomers.length === 0 && !loading && (
            <div className="no-customers">
              <p>No customers found.</p>
            </div>
          )}
        </div>

        {selectedCustomer && (
          <div className="customer-details">
            <div className="details-header">
              <h3>Customer Details: {selectedCustomer.name}</h3>
              <button 
                onClick={() => setSelectedCustomer(null)}
                className="close-button"
              >
                ×
              </button>
            </div>
            
            <div className="customer-profile">
              <div className="profile-info">
                <p><strong>Phone:</strong> {selectedCustomer.phonenumber}</p>
                {selectedCustomer.phone2 && selectedCustomer.phone2 !== 'Not provided' && (
                  <p><strong>Alternate Phone:</strong> {selectedCustomer.phone2}</p>
                )}
                {selectedCustomer.address && selectedCustomer.address !== 'Not provided' && (
                  <p><strong>Address:</strong> {selectedCustomer.address}</p>
                )}
                <p><strong>Customer Since:</strong> {new Date(selectedCustomer.created_at).toLocaleDateString()}</p>
              </div>
            </div>

            <div className="bookings-section">
              <h4>Booking History</h4>
              {customerBookings[selectedCustomer.phonenumber] ? (
                customerBookings[selectedCustomer.phonenumber].length > 0 ? (
                  <div className="bookings-list">
                    {customerBookings[selectedCustomer.phonenumber]
                      .sort((a, b) => new Date(b.date) - new Date(a.date))
                      .map(booking => (
                      <div key={booking.id} className="booking-item">
                        <div className="booking-info">
                          <span className="service">{booking.serviceType}</span>
                          <span className="date">{new Date(booking.date).toLocaleDateString()} at {booking.time}</span>
                          <span className="occasion">{booking.occasion}</span>
                        </div>
                        <div className="booking-status">
                          <span className={`status-badge status-${booking.status || 'pending'}`}>
                            {booking.status || 'pending'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p>No bookings found for this customer.</p>
                )
              ) : (
                <p>Loading bookings...</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default CustomersCRM;
