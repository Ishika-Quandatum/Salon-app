// AdminDashboard.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import OtpInput from 'react-otp-input';
import axios from 'axios';
import './AdminDashboard.css';
import SubscriptionPayments from './SubscriptionPayments';
import CustomersCRM from './CustomersCRM';


const API_BASE_URL = 'https://api.tyds.in'; // Backend server URL

// Msg91 Configuration
const widgetId = '356976635448323935383638';
const tokenAuth = '470172Twsf1uKhWM68d0c7d8P1';

// Predefined service types
const predefinedServiceTypes = [
  { value: 'haircut', label: 'Haircut' },
  { value: 'facial', label: 'Facial' },
  { value: 'threading', label: 'Threading' },
  { value: 'bleach', label: 'Bleach' },
  { value: 'pedicure', label: 'Pedicure' },
  { value: 'manicure', label: 'Manicure' },
  { value: 'hairColouring', label: 'Hair Colouring' },
  { value: 'dye', label: 'Dye' },
  { value: 'waxing', label: 'Waxing' },
  { value: 'oilMassage', label: 'Oil Massage' }
];

function AdminDashboard() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [salonId, setSalonId] = useState('');
  const [otp, setOtp] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [bookings, setBookings] = useState([]);
  const [filteredBookings, setFilteredBookings] = useState([]);
  const [reportType, setReportType] = useState('today');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stats, setStats] = useState({
    total: 0,
    today: 0,
    pending: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0
  });
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [salonDetails, setSalonDetails] = useState({
    salonName: '',
    address: '',
    phone: '',
    whatsappContact: ''
  });
  const [services, setServices] = useState([]);
  const [selectedServices, setSelectedServices] = useState([]);
  const [customService, setCustomService] = useState({
    name: '',
    duration: '',
    price: ''
  });
  const [sessionToken, setSessionToken] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [msg91Loaded, setMsg91Loaded] = useState(false);
  const [msg91Loading, setMsg91Loading] = useState(false);
  const [otpTimer, setOtpTimer] = useState(120);
  const [canResendOtp, setCanResendOtp] = useState(false);
  const [lastTransactionId, setLastTransactionId] = useState('');
  const navigate = useNavigate();

  function formatPhoneNumber(input) {
    // Remove all non-digit characters
    if (!input) return '';
    let digits = input.replace(/\D/g, '');
    
    // If we have 12 digits and it starts with 91, remove the 91
    if (digits.length === 12 && digits.startsWith('91')) {
        digits = digits.substring(2);
    }
    
    // If we have exactly 10 digits, format with +91
    if (digits.length === 10) {
        return '+91' + digits;
    } else {
        // Return original input or handle error as needed
        return input;
    }
  }

  // Load Msg91 SDK
  useEffect(() => {
    const loadMsg91SDK = () => {
      if (window.sendOtp || msg91Loaded || msg91Loading) {
        return;
      }
      
      const existingScript = document.querySelector('script[src="https://verify.msg91.com/otp-provider.js"]');
      if (existingScript) {
        console.log('Msg91 SDK script already exists');
        return;
      }

      setMsg91Loading(true);
      
      const configuration = {
        widgetId: widgetId,
        tokenAuth: tokenAuth,
        identifier: salonId || 'default',
        exposeMethods: true,
        success: (data) => {
          console.log('Msg91 success callback:', data);
        },
        failure: (error) => {
          console.log('Msg91 failure callback:', error);
          setError('OTP verification failed. Please try again.');
        }
      };

      const script = document.createElement('script');
      script.type = 'text/javascript';
      script.src = 'https://verify.msg91.com/otp-provider.js';
      
      script.onload = () => {
        if (window.initSendOTP) {
          try {
            window.initSendOTP(configuration);
            setMsg91Loaded(true);
            setMsg91Loading(false);
            console.log('Msg91 SDK loaded successfully for Admin Dashboard');
          } catch (error) {
            console.error('Error initializing Msg91:', error);
            setMsg91Loading(false);
          }
        } else {
          setMsg91Loading(false);
          console.error('Msg91 init function not found');
        }
      };
      
      script.onerror = () => {
        setMsg91Loading(false);
        console.error('Failed to load Msg91 SDK');
        setError('Failed to load verification service. Please refresh the page.');
      };
      
      document.head.appendChild(script);
    };

    if (!isLoggedIn) {
      loadMsg91SDK();
    }
  }, [isLoggedIn, msg91Loaded, msg91Loading, salonId]);

  // Auto-login with stored session
  useEffect(() => {
    const autoLogin = async () => {
      const token = localStorage.getItem('adminSessionToken');
      const savedSalonId = localStorage.getItem('adminSalonId');
      
      if (token && savedSalonId) {
        setSessionToken(token);
        setSalonId(savedSalonId);
         setIsLoggedIn(true);
        
      }
    };

    autoLogin();
  }, []);
useEffect(() => {
  if (isLoggedIn && sessionToken && salonId) {
    fetchInitialData(sessionToken, salonId);
  }
}, [isLoggedIn, sessionToken, salonId]);
  // OTP Timer
  useEffect(() => {
    let timer;
    if (!isLoggedIn && otpTimer > 0) {
      timer = setTimeout(() => {
        setOtpTimer(prev => prev - 1);
      }, 1000);
    } else if (otpTimer === 0) {
      setCanResendOtp(true);
    }
    
    return () => clearTimeout(timer);
  }, [isLoggedIn, otpTimer]);

  // Fetch initial data after successful login
  const fetchInitialData = async (token, salonId) => {
    try {
      await Promise.all([
        fetchBookings(token, salonId),
        fetchSalonDetails(token, salonId),
        fetchServices(token, salonId)
      ]);
    } catch (error) {
      console.error('Error fetching initial data:', error);
      setError('Failed to load dashboard data');
    }
  };

  // Fetch bookings with authentication
  const fetchBookings = async (token, salonId) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/bookings/salon/${salonId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setBookings(response.data);
      calculateStats(response.data);
    } catch (error) {
      console.error('Error fetching bookings:', error);
      if (error.response && error.response.status === 401) {
        setError('Authentication required. Please log in again.');
        handleLogout();
      } else {
        setError('Failed to fetch bookings');
      }
    }
  };

  // Fetch salon details with authentication
  const fetchSalonDetails = async (token, salonId) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/auth/salon/details/${salonId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.data) {
        setSalonDetails({
          salonName: response.data.salonName || '',
          address: response.data.address || '',
          phone: response.data.phone || '',
          registeredPhone: response.data.registeredPhone,
          whatsappContact: response.data.whatsappContact || response.data.phone || ''
        });
        setPhoneNumber(response.data.registeredPhone || '');
      }
    } catch (error) {
      console.error('Error fetching salon details:', error);
      if (error.response && error.response.status === 401) {
        setError('Authentication required. Please log in again.');
        handleLogout();
      } else {
        setError('Failed to fetch salon details');
      }
    }
  };

  // Fetch services with authentication
  const fetchServices = async (token, salonId) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/services/salon/${salonId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setServices(response.data);
      
      // Initialize selected services based on what's already in the database
      const selected = response.data.map(service => service.value);
      setSelectedServices(selected);
    } catch (error) {
      console.error('Error fetching services:', error);
      if (error.response && error.response.status === 401) {
        setError('Authentication required. Please log in again.');
        handleLogout();
      } else {
        setError('Failed to fetch services');
      }
      // Fallback to empty array if API fails
      setServices([]);
      setSelectedServices([]);
    }
  };

  // Calculate statistics based on current bookings
  const calculateStats = (bookingsData) => {
    const today = new Date().toISOString().split('T')[0];
    const todayBookings = bookingsData.filter(booking => booking.date === today);
    const pendingBookings = bookingsData.filter(booking => !booking.status || booking.status === 'pending');
    const confirmedBookings = bookingsData.filter(booking => booking.status === 'confirmed');
    const completedBookings = bookingsData.filter(booking => booking.status === 'completed');
    const cancelledBookings = bookingsData.filter(booking => booking.status === 'cancelled');
    
    setStats({
      total: bookingsData.length,
      today: todayBookings.length,
      pending: pendingBookings.length,
      confirmed: confirmedBookings.length,
      completed: completedBookings.length,
      cancelled: cancelledBookings.length
    });
  };

  // Filter bookings based on selected report type and status
  useEffect(() => {
    let result = [...bookings];
    
    // Apply date filter based on report type
    const today = new Date();
    
    switch (reportType) {
      case 'today':
        const todayStr = today.toISOString().split('T')[0];
        result = result.filter(booking => booking.date === todayStr);
        break;
        
      case 'last7days':
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(today.getDate() - 7);
        result = result.filter(booking => {
          const bookingDate = new Date(booking.date);
          return bookingDate >= sevenDaysAgo && bookingDate <= today;
        });
        break;
        
      case 'thisMonth':
        const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        result = result.filter(booking => {
          const bookingDate = new Date(booking.date);
          return bookingDate >= firstDayOfMonth && bookingDate <= lastDayOfMonth;
        });
        break;
        
      case 'lastMonth':
        const firstDayLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        const lastDayLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
        result = result.filter(booking => {
          const bookingDate = new Date(booking.date);
          return bookingDate >= firstDayLastMonth && bookingDate <= lastDayLastMonth;
        });
        break;
        
      case 'custom':
        if (customStartDate && customEndDate) {
          result = result.filter(booking => {
            const bookingDate = new Date(booking.date);
            const startDate = new Date(customStartDate);
            const endDate = new Date(customEndDate);
            return bookingDate >= startDate && bookingDate <= endDate;
          });
        }
        break;
        
      default:
        break;
    }
    
    // Filter by status
    if (statusFilter !== 'all') {
      result = result.filter(booking => booking.status === statusFilter);
    }
    
    setFilteredBookings(result);
  }, [bookings, reportType, customStartDate, customEndDate, statusFilter]);

  // Fetch salon details when navigating to account page
  useEffect(() => {
    if (currentPage === 'account' && isLoggedIn && sessionToken && salonId) {
      fetchSalonDetails(sessionToken, salonId);
    }
  }, [currentPage, isLoggedIn, sessionToken, salonId]);

  const handleSalonIdChange = (e) => {
    setSalonId(formatPhoneNumber(e.target.value));
  };

  // Wait for Msg91 SDK to be ready
  const waitForMsg91 = (maxWaitTime = 5000) => {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      
      const checkInterval = setInterval(() => {
        if (window.sendOtp && window.verifyOtp && window.retryOtp) {
          clearInterval(checkInterval);
          resolve(true);
        } else if (Date.now() - startTime > maxWaitTime) {
          clearInterval(checkInterval);
          if (window.sendOtp || window.verifyOtp) {
            console.warn('Msg91 functions available despite initialization issues');
            resolve(true);
          } else {
            reject(new Error('Msg91 SDK timeout'));
          }
        }
      }, 100);
    });
  };

  // Format phone number for Msg91
  const formatPhoneForMsg91 = (phone) => {
    const cleaned = phone.replace(/\D/g, '');
    
    // Remove leading 0 if present
    let formatted = cleaned.replace(/^0+/, '');
    
    // Ensure it starts with 91 for Indian numbers
    if (!formatted.startsWith('91')) {
      formatted = '91' + formatted;
    }
    
    console.log('Phone number formatted for Msg91:', formatted, 'Length:', formatted.length);
    
    // Allow 10-digit numbers without country code and 12-digit with country code
    if (formatted.length === 10) {
      return '91' + formatted;
    } else if (formatted.length === 12) {
      return formatted;
    } else {
      console.warn('Phone number may be invalid:', formatted);
      return formatted;
    }
  };

  // Send OTP using Msg91
  const sendOTP = async () => {
    if (!salonId) {
      setError('Please enter your Salon ID');
      return;
    }

    setIsLoading(true);
    setError('');
    
    try {
      // First check if salon exists (public endpoint)
      const response = await axios.get(`${API_BASE_URL}/auth/salon/exists/${salonId}`);
      
      if (response.data.exists) {
        // Store the phone number for OTP verification
        setPhoneNumber(response.data.phone);
        
        // Wait for Msg91 SDK to be ready
        await waitForMsg91();
        
        // Format phone number for Msg91
        const formattedNumber = formatPhoneForMsg91(response.data.phone);
        
        return new Promise((resolve, reject) => {
          window.sendOtp(
            formattedNumber,
            (data) => {
              console.log('OTP sent successfully - Transaction ID:', data.message, 'Phone:', formattedNumber);
              setLastTransactionId(data.message);
              
              setIsLoading(false);
              setOtpTimer(120);
              setCanResendOtp(false);
              alert(`OTP sent to ${response.data.phone}`);
              resolve(data);
            },
            (error) => {
              console.error('Error sending OTP:', error);
              
              // Specific error messages
              if (error.message?.includes('DND') || error.code === 702) {
                setError('Number is on DND. Please try voice call or WhatsApp.');
              } else if (error.message?.includes('balance')) {
                setError('Service temporarily unavailable. Please try again later.');
              } else {
                setError('Failed to send OTP. Please try a different method.');
              }
              
              setIsLoading(false);
              reject(error);
            }
          );
        });
      } else {
        setError('Salon ID not found');
        setIsLoading(false);
      }
    } catch (error) {
      console.error('Error sending OTP:', error);
      setError(error.message || 'Error verifying salon. Please try again.');
      setIsLoading(false);
    }
  };

  // Verify OTP using Msg91
  const verifyOTP = async () => {
    if (otp.length !== 6) {
      setError('Please enter a valid 6-digit OTP');
      return;
    }

    if (!phoneNumber) {
      setError('Please send OTP first');
      return;
    }

    setIsLoading(true);
    setError('');
    
    try {
      // Wait for Msg91 SDK to be ready
      await waitForMsg91();
      
      // Format phone number for Msg91
      const formattedNumber = formatPhoneForMsg91(phoneNumber);
      
      return new Promise((resolve, reject) => {
        window.verifyOtp(
          otp,
          async (data) => {
            console.log('OTP verified successfully:', data);
            
            try {
              // Create session with backend
              const response = await axios.post(`${API_BASE_URL}/auth/msg91/create-session`, {
                phoneNumber: formattedNumber
              });
              
              if (response.data.user && response.data.sessionToken) {
                // Store the session token
                const token = response.data.sessionToken;
                setSessionToken(token);
                localStorage.setItem('adminSessionToken', token);
                localStorage.setItem('adminSalonId', salonId);
                localStorage.setItem('adminLoginTime', new Date().toISOString());
                
                setIsLoggedIn(true);
                setError('');
                setOtp(''); // Clear OTP after successful login
                
                // Now fetch all the data that requires authentication
                await fetchInitialData(token, salonId);
                resolve(response.data);
              }
            } catch (error) {
              console.error('Error creating session:', error);
              setError('Failed to create session. Please try again.');
              setIsLoading(false);
              reject(error);
            }
          },
          (error) => {
            console.error('Error verifying OTP:', error);
            setError('Invalid OTP. Please try again.');
            setIsLoading(false);
            reject(error);
          }
        );
      });
    } catch (error) {
      console.error('Error verifying OTP:', error);
      setError('Verification service not ready. Please try again.');
      setIsLoading(false);
    }
  };

  // Resend OTP using Msg91
  const resendOTP = async (channel = 'SMS') => {
    try {
      setIsLoading(true);
      setError('');
      
      if (!phoneNumber) {
        setError('Please send OTP first');
        return;
      }

      // Wait for Msg91 SDK to be ready
      await waitForMsg91();
      
      // Format phone number for Msg91
      const formattedNumber = formatPhoneForMsg91(phoneNumber);
      
      return new Promise((resolve, reject) => {
        window.retryOtp(
          channel,
          (data) => {
            console.log(`OTP resent successfully via channel ${channel}:`, data);
            setLastTransactionId(data.message);
            setIsLoading(false);
            setOtpTimer(120);
            setCanResendOtp(false);
            alert(`OTP resent to ${phoneNumber}`);
            resolve(data);
          },
          (error) => {
            console.error(`Error resending OTP via channel ${channel}:`, error);
            
            const errorMessages = {
              'SMS': 'Failed to resend via SMS. Please try again.',
              'VOICE': 'Failed to resend via Voice Call. Please try SMS instead.',
              'WHATSAPP': 'Failed to resend via WhatsApp. Please try SMS instead.',
              'EMAIL': 'Failed to resend via Email. Please try SMS instead.',
              'SMART_OTP': 'Failed to resend via Smart OTP. Please try SMS instead.'
            };
            
            setError(errorMessages[channel] || 'Failed to resend OTP. Please try again.');
            setIsLoading(false);
            reject(error);
          }
        );
      });
    } catch (error) {
      console.error('Error in resendOTP:', error);
      setError(error.message || 'Failed to resend OTP. Please try again.');
      setIsLoading(false);
    }
  };

  const updateBookingStatus = async (bookingId, newStatus) => {
    try {
      // First get the current booking data
      const response = await axios.get(`${API_BASE_URL}/bookings/${bookingId}`, {
        headers: { 'Authorization': `Bearer ${sessionToken}` }
      });
      const bookingData = response.data;
      
      // Update the status field
      const updatedBooking = {
        ...bookingData,
        status: newStatus
      };
      
      // Send the update
      await axios.put(`${API_BASE_URL}/bookings/${bookingId}`, updatedBooking, {
        headers: { 'Authorization': `Bearer ${sessionToken}` }
      });
      
      // Refresh the bookings list
      fetchBookings(sessionToken, salonId);
    } catch (error) {
      console.error('Error updating booking status:', error);
      if (error.response && error.response.status === 401) {
        setError('Authentication required. Please log in again.');
        handleLogout();
      } else {
        setError('Failed to update booking status');
      }
    }
  };

  const handleSalonDetailsUpdate = (field, value) => {
    setSalonDetails(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSaveSalonDetails = async () => {
    try {
      // Save salon details to API
    const response = await axios.post(`${API_BASE_URL}/auth/salon/details`, {
        salonId: salonId,
        salonName: salonDetails.salonName,
        address: salonDetails.address,
        phone: salonDetails.phone,
        registeredPhone: salonDetails.registeredPhone
      }, {
        headers: { 'Authorization': `Bearer ${sessionToken}` }
      });
      
      if (response.data.success) {
        alert('Salon details saved successfully!');
      } else {
        setError('Failed to save salon details');
      }
    } catch (error) {
      console.error('Error saving salon details:', error);
      if (error.response && error.response.status === 401) {
        setError('Authentication required. Please log in again.');
        handleLogout();
      } else {
        setError('Failed to save salon details');
      }
    }
  };

  const handleServiceToggle = (serviceValue) => {
    setSelectedServices(prev => {
      if (prev.includes(serviceValue)) {
        return prev.filter(value => value !== serviceValue);
      } else {
        return [...prev, serviceValue];
      }
    });
  };

  const handleCustomServiceChange = (field, value) => {
    setCustomService(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleAddCustomService = async () => {
    if (!customService.name || !customService.duration || !customService.price) {
      setError('Please fill all custom service fields');
      return;
    }

    try {
      const response = await axios.post(`${API_BASE_URL}/services`, {
        name: customService.name,
        duration: customService.duration,
        price: customService.price,
        salonId: salonId,
        isCustom: true
      }, {
        headers: { 'Authorization': `Bearer ${sessionToken}` }
      });
      
      // Refresh the services list
      await fetchServices(sessionToken, salonId);
      setCustomService({ name: '', duration: '', price: '' });
      alert('Custom service added successfully!');
    } catch (error) {
      console.error('Error adding custom service:', error);
      if (error.response && error.response.status === 401) {
        setError('Authentication required. Please log in again.');
        handleLogout();
      } else {
        setError('Failed to add custom service');
      }
    }
  };

  const handleSaveServices = async () => {
    try {
      // First, delete all existing services for this salon
      await axios.delete(`${API_BASE_URL}/services/salon/${salonId}`, {
        headers: { 'Authorization': `Bearer ${sessionToken}` }
      });
      
      // Then add all selected services
      const servicePromises = selectedServices.map(serviceValue => {
        const service = predefinedServiceTypes.find(s => s.value === serviceValue);
        return axios.post(`${API_BASE_URL}/services`, {
          name: service.label,
          value: service.value,
          duration: '30 mins', // Default duration
          price: '$25', // Default price
          salonId: salonId,
          isCustom: false
        }, {
          headers: { 'Authorization': `Bearer ${sessionToken}` }
        });
      });
      
      await Promise.all(servicePromises);
      
      // Refresh the services list
      await fetchServices(sessionToken, salonId);
      alert('Services saved successfully!');
    } catch (error) {
      console.error('Error saving services:', error);
      if (error.response && error.response.status === 401) {
        setError('Authentication required. Please log in again.');
        handleLogout();
      } else {
        setError('Failed to save services');
      }
    }
  };

  const handleDeleteCustomService = async (serviceId) => {
    if (!window.confirm('Are you sure you want to delete this custom service?')) {
      return;
    }

    try {
      await axios.delete(`${API_BASE_URL}/services/${serviceId}`, {
        headers: { 'Authorization': `Bearer ${sessionToken}` }
      });
      
      // Refresh the services list
      await fetchServices(sessionToken, salonId);
      alert('Custom service deleted successfully!');
    } catch (error) {
      console.error('Error deleting custom service:', error);
      if (error.response && error.response.status === 401) {
        setError('Authentication required. Please log in again.');
        handleLogout();
      } else {
        setError('Failed to delete custom service');
      }
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setSalonId('');
    setOtp('');
    setSessionToken('');
    setPhoneNumber('');
    // Clear all stored session data
    localStorage.removeItem('adminSessionToken');
    localStorage.removeItem('adminSalonId');
    localStorage.removeItem('adminLoginTime');
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isLoggedIn) {
    // Show loading while checking session
    if (isLoading && localStorage.getItem('adminSessionToken')) {
      return (
        <div className="admin-dashboard">
          <div className="admin-login-container">
            <h2>Salon Admin Login</h2>
            <div className="loading-message">
              <p>Restoring your session...</p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="admin-dashboard">
        <div className="admin-login-container">
          <h2>Salon Admin Login</h2>
          <div className="login-form">
            <div className="form-group">
              <label htmlFor="salonId">Salon ID:</label>
              <input
                type="text"
                id="salonId"
                value={salonId}
                onChange={handleSalonIdChange}
                placeholder="Enter your Salon ID"
              />
            </div>
            
            <button 
              onClick={sendOTP} 
              disabled={isLoading || !salonId || msg91Loading}
              className="otp-button"
            >
              {isLoading ? 'Sending...' : (msg91Loading ? 'Loading...' : 'Send OTP')}
            </button>
            
            <div className="otp-section">
              <label>Enter OTP:</label>
              <OtpInput
                value={otp}
                onChange={setOtp}
                numInputs={6}
                renderSeparator={<span>-</span>}
                renderInput={(props) => <input {...props} type="tel" inputMode="numeric"/>}
                inputStyle={{
                  width: '2.5rem',
                  height: '2.5rem',
                  margin: '0 0.5rem',
                  fontSize: '1rem',
                  borderRadius: '4px',
                  padding: '0px',
                  color:'#000',
                  border: '1px solid #ccc'
                }}
              />
            </div>
            
            <button 
              onClick={verifyOTP} 
              disabled={isLoading || otp.length !== 6 || !phoneNumber}
              className="login-button"
            >
              {isLoading ? 'Verifying...' : 'Login'}
            </button>

            {/* OTP Timer and Resend Options */}
            {phoneNumber && (
              <div className="otp-actions">
                <div className="timer">
                  <p class="whitelabel">Time remaining: {formatTime(otpTimer)}</p>
                </div>
                
                <div className="resend-options">
                  <button 
                    onClick={() => resendOTP('SMS')} 
                    disabled={!canResendOtp || isLoading}
                    className="resend-button"
                  >
                    Resend via SMS
                  </button>
                  
                  <div className="channel-buttons">
                    <button onClick={() => resendOTP('VOICE')} disabled={isLoading}>
                      Resend via Voice
                    </button>
                    <button onClick={() => resendOTP('WHATSAPP')} disabled={isLoading}>
                      Resend via WhatsApp
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            {error && <div className="error-message">{error}</div>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-dashboard">
      <div className="admin-header">
        <h1>Salon Admin Dashboard</h1>
        <div className="salon-info">
          <span>Salon ID: {salonId}</span>
          <button onClick={handleLogout} className="logout-button">Logout</button>
        </div>
      </div>

      {/* Navigation Menu */}
      <div className="admin-nav">
  <button 
    className={currentPage === 'dashboard' ? 'nav-button active' : 'nav-button'}
    onClick={() => setCurrentPage('dashboard')}
  >
    Dashboard
  </button>
  <button 
    className={currentPage === 'crm' ? 'nav-button active' : 'nav-button'}
    onClick={() => setCurrentPage('crm')}
  >
    CRM
  </button>
  <button 
    className={currentPage === 'account' ? 'nav-button active' : 'nav-button'}
    onClick={() => setCurrentPage('account')}
  >
    My Account
  </button>
  <button 
    className={currentPage === 'subscription' ? 'nav-button active' : 'nav-button'}
    onClick={() => setCurrentPage('subscription')}
  >
    Subscription
  </button>
  <button 
    className={currentPage === 'settings' ? 'nav-button active' : 'nav-button'}
    onClick={() => setCurrentPage('settings')}
  >
    Settings
  </button>
</div>

      {/* Dashboard Page */}
      {currentPage === 'dashboard' && (
        <>
          <div className="stats-container">
            <div className="stat-card">
              <h3>Total Appointments</h3>
              <p className="stat-number">{stats.total}</p>
            </div>
            <div className="stat-card">
              <h3>Today</h3>
              <p className="stat-number">{stats.today}</p>
            </div>
            <div className="stat-card">
              <h3>Pending</h3>
              <p className="stat-number">{stats.pending}</p>
            </div>
            <div className="stat-card">
              <h3>Confirmed</h3>
              <p className="stat-number">{stats.confirmed}</p>
            </div>
            <div className="stat-card">
              <h3>Completed</h3>
              <p className="stat-number">{stats.completed}</p>
            </div>
            <div className="stat-card">
              <h3>Cancelled</h3>
              <p className="stat-number">{stats.cancelled}</p>
            </div>
          </div>
          
          <div className="reports-container">
            <h2>Reports & Analytics</h2>
            
            <div className="report-filters">
              <div className="filter-group">
                <label htmlFor="reportType">Report Period:</label>
                <select
                  id="reportType"
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                >
                  <option value="today">Today</option>
                  <option value="last7days">Last 7 Days</option>
                  <option value="thisMonth">This Month</option>
                  <option value='lastMonth'>Last Month</option>
                  <option value='custom'>Custom Date Range</option>
                </select>
              </div>
              
              {reportType === 'custom' && (
                <div className="custom-date-range">
                  <div className="filter-group">
                    <label htmlFor="startDate">Start Date:</label>
                    <input
                      type="date"
                      id="startDate"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                    />
                  </div>
                  <div className="filter-group">
                    <label htmlFor="endDate">End Date:</label>
                    <input
                      type="date"
                      id="endDate"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                    />
                  </div>
                </div>
              )}
              
              <div className="filter-group">
                <label htmlFor="statusFilter">Status:</label>
                <select
                  id="statusFilter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              
              <button onClick={() => fetchBookings(sessionToken, salonId)} className="refresh-button">
                Refresh Data
              </button>
            </div>
            
            <div className="report-summary">
              <h3>
                {reportType === 'today' && "Today's Appointments"}
                {reportType === 'last7days' && "Last 7 Days Appointments"}
                {reportType === 'thisMonth' && "This Month's Appointments"}
                {reportType === 'lastMonth' && "Last Month's Appointments"}
                {reportType === 'custom' && "Custom Date Range Appointments"}
                {statusFilter !== 'all' && ` - ${statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)}`}
              </h3>
              <p>Total: {filteredBookings.length} appointments</p>
            </div>
          </div>
          
          <div className="bookings-container">
            <h2>Appointment Details</h2>
            {filteredBookings.length === 0 ? (
              <p>No appointments found for the selected filters.</p>
            ) : (
              <table className="bookings-table">
                <thead>
                  <tr>
                    <th>Customer Name</th>
                    <th>Phone</th>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Service</th>
                    <th>Occasion</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBookings.map(booking => (
                    <tr key={booking.id}>
                      <td>{booking.name}</td>
                      <td>{booking.phone}</td>
                      <td>{booking.date}</td>
                      <td>{booking.time}</td>
                      <td>{booking.serviceType}</td>
                      <td>{booking.occasion}</td>
                      <td>
                        <span className={`status-badge status-${booking.status || 'pending'}`}>
                          {booking.status || 'pending'}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          {(booking.status !== 'confirmed' || !booking.status) && (
                            <button 
                              onClick={() => updateBookingStatus(booking.id, 'confirmed')}
                              className="btn-confirm"
                            >
                              Confirm
                            </button>
                          )}
                          {booking.status !== 'completed' && (
                            <button 
                              onClick={() => updateBookingStatus(booking.id, 'completed')}
                              className="btn-complete"
                            >
                              Complete
                            </button>
                          )}
                          {booking.status !== 'cancelled' && (
                            <button 
                              onClick={() => updateBookingStatus(booking.id, 'cancelled')}
                              className="btn-cancel"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
      {currentPage === 'subscription' && (
        <SubscriptionPayments 
          salonId={salonId}
          salonDetails={salonDetails}
          sessionToken={sessionToken}
        />
      )}
      {currentPage === 'crm' && (
 	 <CustomersCRM 
 	   salonId={salonId}
  	  sessionToken={sessionToken}
 	 />
	)}
      {/* My Account Page */}
      {currentPage === 'account' && (
        <div className="account-container">
          <h2>My Account</h2>
          <div className="account-form">
            <div className="form-group">
              <label htmlFor="salonName">Salon Name:</label>
              <input
                type="text"
                id="salonName"
                value={salonDetails.salonName}
                onChange={(e) => handleSalonDetailsUpdate('salonName', e.target.value)}
                placeholder="Enter salon name"
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="address">Address:</label>
              <textarea
                id="address"
                value={salonDetails.address}
                onChange={(e) => handleSalonDetailsUpdate('address', e.target.value)}
                placeholder="Enter salon address"
                rows="3"
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="phone">Phone Number:</label>
              <input
                type="tel"
                id="registeredPhone"
                value={formatPhoneNumber(salonDetails?.registeredPhone)}
                readOnly
                onChange={(e) => handleSalonDetailsUpdate('registeredPhone', e.target.value)}
                placeholder="Enter phone number"
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="whatsappContact">WhatsApp Contact:</label>
              <input
                type="tel"
                id="phone"
                value={salonDetails.phone}
                onChange={(e) => handleSalonDetailsUpdate('phone', e.target.value)}
                placeholder="Enter WhatsApp number"
              />
            </div>
            
            <button onClick={handleSaveSalonDetails} className="save-button">
              Save Changes
            </button>
          </div>
        </div>
      )}

      {/* Settings Page */}
      {currentPage === 'settings' && (
        <div className="settings-container">
          <h2>Services Management</h2>
          
          <div className="services-selection">
            <h3>Select Available Services</h3>
            <div className="services-checkbox-grid">
              {predefinedServiceTypes.map(service => (
                <div key={service.value} className="checkbox-item">
                  <input
                    type="checkbox"
                    id={service.value}
                    checked={selectedServices.includes(service.value)}
                    onChange={() => handleServiceToggle(service.value)}
                  />
                  <label htmlFor={service.value}>{service.label}</label>
                </div>
              ))}
            </div>
            
            <button onClick={handleSaveServices} className="save-button">
              Save Services
            </button>
          </div>
          
          <div className="custom-service-form">
            <h3>Add Custom Service</h3>
            
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="customServiceName">Service Name:</label>
                <input
                  type="text"
                  id="customServiceName"
                  value={customService.name}
                  onChange={(e) => handleCustomServiceChange('name', e.target.value)}
                  placeholder="Enter custom service name"
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="customServiceDuration">Duration:</label>
                <input
                  type="text"
                  id="customServiceDuration"
                  value={customService.duration}
                  onChange={(e) => handleCustomServiceChange('duration', e.target.value)}
                  placeholder="e.g., 30 mins"
                />
              </div>
              
              <div className="formGroup">
                <label htmlFor="customServicePrice">Price:</label>
                <input
                  type="text"
                  id="customServicePrice"
                  value={customService.price}
                  onChange={(e) => handleCustomServiceChange('price', e.target.value)}
                  placeholder="e.g., $25"
                />
              </div>
            </div>
            
            <button onClick={handleAddCustomService} className="save-button">
              Add Custom Service
            </button>
          </div>
          
          <div className="custom-services-list">
            <h3>Custom Services</h3>
            {services.filter(service => service.isCustom).length === 0 ? (
              <p>No custom services added yet.</p>
            ) : (
              <table className="services-table">
                <thead>
                  <tr>
                    <th>Service Name</th>
                    <th>Duration</th>
                    <th>Price</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {services.filter(service => service.isCustom).map(service => (
                    <tr key={service.id}>
                      <td>{service.name}</td>
                      <td>{service.duration}</td>
                      <td>{service.price}</td>
                      <td>
                        <button 
                          onClick={() => handleDeleteCustomService(service.id)}
                          className="btn-delete"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;
