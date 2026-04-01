
import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import DatePicker from 'react-datepicker';
import TimePicker from 'react-time-picker';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import { jwtDecode } from 'jwt-decode';
import { gapi } from 'gapi-script';
import axios from 'axios';
import OtpInput from 'react-otp-input';
import 'react-datepicker/dist/react-datepicker.css';
import 'react-time-picker/dist/TimePicker.css';
import './App.css';

const CLIENT_ID = '858450693810-urr2nmg93lm4ei9srd7spt5n5bscjq7f.apps.googleusercontent.com';
const CALENDAR_ID = 'primary';
const API_BASE_URL = 'https://api.tyds.in';
const widgetId = '356976635448323935383638';
const tokenAuth = '470172Twsf1uKhWM68d0c7d8P1';

document.title = 'Book an Appointment With Your Stylist';

// Msg91 Channel Names
const CHANNELS = {
  SMS: '11',
  VOICE: '4',
  WHATSAPP: '12',
  EMAIL: '3',
  SMART_OTP: 'SMART_OTP'
};

function BookingApp() {
  const [searchParams] = useSearchParams();
  const salonIdFromUrl = searchParams.get('salonId') ? '+' + searchParams.get('salonId').trim() : '';

  // Calculate default time (2 hours from now, rounded to next 30 minutes)
  const getDefaultTime = () => {
    const now = new Date();
    const twoHoursFromNow = new Date(now.getTime() + 2 * 60 * 60 * 1000);

    // Round to next 30 minute interval
    const minutes = twoHoursFromNow.getMinutes();
    const roundedMinutes = minutes < 30 ? 30 : 0;
    const hours = minutes < 30 ? twoHoursFromNow.getHours() : twoHoursFromNow.getHours() + 1;

    twoHoursFromNow.setHours(hours, roundedMinutes, 0, 0);
    return twoHoursFromNow;
  };

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    date: new Date(),
    time: '10:00', // Set default time
    timeSlotType: 'flexible', // 'flexible' or 'specific'
    serviceType: 'facial',
    occasion: 'generic',
    salonId: salonIdFromUrl || ''
  });

  const [errors, setErrors] = useState({});
  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState('');
  const [user, setUser] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [bookingId, setBookingId] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [salonDetails, setSalonDetails] = useState(null);
  const [salonName, setSalonName] = useState('Loading Salon...');
  const [salonError, setSalonError] = useState('');
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [sessionToken, setSessionToken] = useState('');
  const [otpTimer, setOtpTimer] = useState(120);
  const [canResendOtp, setCanResendOtp] = useState(false);
  const [msg91Loaded, setMsg91Loaded] = useState(false);
  const [msg91Loading, setMsg91Loading] = useState(false);
  const [hcaptchaLoaded, setHcaptchaLoaded] = useState(false);
  const [lastTransactionId, setLastTransactionId] = useState('');
  const [minTime, setMinTime] = useState(null);

  // Time slots for the dropdowns
  const timeSlots = [
    '06:00', '06:30', '07:00', '07:30', '08:00', '08:30', '09:00', '09:30',
    '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
    '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
    '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30'
  ];

  const serviceTypes = [
    { "value": "haircut", "label": "Haircut" },
    { "value": "facial", "label": "Facial" },
    { "value": "threading", "label": "Threading" },
    { "value": "bleach", "label": "Bleach" },
    { "value": "pedicure", "label": "Pedicure" },
    { "value": "manicure", "label": "Manicure" },
    { "value": "hairColouring", "label": "Hair Colouring" },
    { "value": "dye", "label": "Dye" },
    { "value": "waxing", "label": "Waxing" },
    { "value": "oilMassage", "label": "Oil Massage" }
  ];

  const occasions = [
    { "value": "birthday", "label": "Birthday" },
    { "value": "kidsBirthday", "label": "Kids Birthday" },
    { "value": "wedding", "label": "Wedding" },
    { "value": "weddingAnniversary", "label": "Wedding Anniversary" },
    { "value": "spouseBirthday", "label": "Spouse Birthday" },
    { "value": "engagementDay", "label": "Engagement Day" },
    { "value": "babyShower", "label": "Baby Shower" },
    { "value": "graduation", "label": "Graduation" },
    { "value": "prom", "label": "Prom" },
    { "value": "dateNight", "label": "Date Night" },
    { "value": "jobInterview", "label": "Job Interview" },
    { "value": "specialEvent", "label": "Special Event" },
    { "value": "other", "label": "Other" }
  ];


  const getMinTime = () => {
    const now = new Date();
    const selectedDate = formData.date;

    // Check if selected date is today
    const isToday = selectedDate.toDateString() === now.toDateString();

    if (isToday) {
      // For today, minimum time is current time + 1 hour, rounded to next 30 minutes
      const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);
      const minutes = oneHourFromNow.getMinutes();
      const roundedMinutes = minutes < 30 ? 30 : 0;
      const hours = minutes < 30 ? oneHourFromNow.getHours() : oneHourFromNow.getHours() + 1;

      const minTime = new Date(oneHourFromNow);
      minTime.setHours(hours, roundedMinutes, 0, 0);
      return minTime;
    }

    // For future dates, minimum time is 8:00 AM
    const min = new Date(selectedDate);
    min.setHours(8, 0, 0, 0);
    return min;
  };

  const getMaxTime = () => {
    const selectedDate = new Date(formData.date);
    const max = new Date(selectedDate);
    max.setHours(18, 0, 0, 0);
    return max;
  };

  // Load hCaptcha first, then Msg91 SDK
  useEffect(() => {
    const loadHCaptcha = () => {
      if (window.hcaptcha || hcaptchaLoaded) {
        setHcaptchaLoaded(true);
        return;
      }

      console.log('Loading hCaptcha...');
      const hcaptchaScript = document.createElement('script');
      hcaptchaScript.src = 'https://js.hcaptcha.com/1/api.js';
      hcaptchaScript.async = true;
      hcaptchaScript.defer = true;

      hcaptchaScript.onload = () => {
        console.log('hCaptcha loaded successfully');
        setHcaptchaLoaded(true);
      };

      hcaptchaScript.onerror = () => {
        console.error('Failed to load hCaptcha');
        setHcaptchaLoaded(true); // Continue anyway
      };

      document.head.appendChild(hcaptchaScript);
    };

    loadHCaptcha();
  }, []);

  useEffect(() => {
    setMinTime(getMinTime());
  }, [formData.date]);

  // Load Msg91 SDK after hCaptcha is loaded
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
        identifier: formData.phone || 'default',
        exposeMethods: true,
        success: (data) => {
          console.log('Msg91 success callback:', data);
        },
        failure: (error) => {
          console.log('Msg91 failure callback:', error);
          setOtpError('OTP verification failed. Please try again.');
        }
      };

      const script = document.createElement('script');
      script.type = 'text/javascript';
      script.src = 'https://verify.msg91.com/otp-provider.js';

      script.onload = () => {
        if (window.initSendOTP) {
          // Wait for hCaptcha to be ready or proceed if it's not required
          const initializeMsg91 = () => {
            try {
              window.initSendOTP(configuration);
              setMsg91Loaded(true);
              setMsg91Loading(false);
              console.log('Msg91 SDK loaded successfully');
            } catch (error) {
              if (error.message.includes('h-captcha') || error.message.includes('hCaptcha')) {
                console.warn('hCaptcha integration issue, but SDK may still work:', error);
                setMsg91Loaded(true);
                setMsg91Loading(false);
              } else {
                console.error('Error initializing Msg91:', error);
                setMsg91Loading(false);
              }
            }
          };

          if (window.hcaptcha) {
            initializeMsg91();
          } else {
            setTimeout(initializeMsg91, 1000);
          }
        } else {
          setMsg91Loading(false);
          console.error('Msg91 init function not found');
        }
      };

      script.onerror = () => {
        setMsg91Loading(false);
        console.error('Failed to load Msg91 SDK');
        setOtpError('Failed to load verification service. Please refresh the page.');
      };

      document.head.appendChild(script);
    };

    if ((step === 1 || step === 2) && hcaptchaLoaded) {
      loadMsg91SDK();
    }
  }, [step, msg91Loaded, msg91Loading, hcaptchaLoaded, formData.phone]);

  // Get session token from localStorage on component mount
  useEffect(() => {
    const token = localStorage.getItem('sessionToken');
    if (token) {
      setSessionToken(token);
    }
  }, []);

  // Fetch salon details from public endpoint on component mount
  useEffect(() => {
    const fetchSalonName = async () => {
      if (!salonIdFromUrl) {
        setSalonName('Invalid Booking Link');
        setSalonError('No salon ID provided in the URL. Please use a valid booking link.');
        return;
      }

      try {
        console.log('Fetching salon name for ID:', salonIdFromUrl);

        const response = await axios.get(`${API_BASE_URL}/auth/salon/exists/${salonIdFromUrl}`);

        if (response.data.exists) {
          console.log('Salon found:', response.data.salonName);
          setSalonName(response.data.salonName);
          setSalonError('');

          setSalonDetails({
            salonName: response.data.salonName,
            phone: response.data.phone
          });
        } else {
          console.log('No salon found for this ID');
          setSalonName('Invalid Salon');
          setSalonError('Salon not found. Please check the booking link.');
        }
      } catch (error) {
        console.error('Error fetching salon details:', error);
        setSalonName('Error Loading Salon');
        setSalonError('Error loading salon information. Please try again.');
      }
    };

    fetchSalonName();
  }, [salonIdFromUrl]);

  useEffect(() => {
    const initClient = () => {
      gapi.client.init({
        clientId: CLIENT_ID,
        scope: 'https://www.googleapis.com/auth/calendar'
      });
    };
    gapi.load('client:auth2', initClient);
  }, []);

  // Start OTP timer
  useEffect(() => {
    let timer;
    if (step === 2 && otpTimer > 0) {
      timer = setTimeout(() => {
        setOtpTimer(prev => prev - 1);
      }, 1000);
    } else if (otpTimer === 0) {
      setCanResendOtp(true);
    }

    return () => clearTimeout(timer);
  }, [step, otpTimer]);

  // FIXED: Better phone number formatting
  const formatPhoneNumber = (phone) => {
    const cleaned = phone.replace(/\D/g, '');

    // Remove leading 0 if present
    let formatted = cleaned.replace(/^0+/, '');

    // Ensure it starts with 91 for Indian numbers
    if (!formatted.startsWith('91')) {
      formatted = '91' + formatted;
    }

    console.log('Phone number formatted:', formatted, 'Length:', formatted.length);

    // Allow 10-digit numbers without country code and 12-digit with country code
    if (formatted.length === 10) {
      // This is a valid 10-digit Indian number without country code
      return '91' + formatted;
    } else if (formatted.length === 12) {
      // This is a valid 12-digit number with country code
      return formatted;
    } else {
      console.warn('Phone number may be invalid:', formatted);
      // Still return it and let Msg91 handle the validation
      return formatted;
    }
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

  // FIXED: Better OTP sending with proper phone validation
  const sendVerificationCode = async (phoneNumber) => {
    try {
      setIsSendingOtp(true);
      setOtpError('');

      // Basic phone validation
      if (!phoneNumber || phoneNumber.replace(/\D/g, '').length < 10) {
        throw new Error('Please enter a valid 10-digit phone number');
      }

      // Format phone number for Msg91
      const formattedNumber = formatPhoneNumber(phoneNumber);
      console.log('Sending OTP to:', formattedNumber);

      // Wait for SDK to be ready
      await waitForMsg91();

      return new Promise((resolve, reject) => {
        window.sendOtp(
          formattedNumber,
          (data) => {
            console.log('OTP sent successfully - Transaction ID:', data.message, 'Phone: ', formattedNumber);
            setLastTransactionId(data.message);

            setIsSendingOtp(false);
            setOtpTimer(120);
            setCanResendOtp(false);
            resolve(data);
          },
          (error) => {
            console.error('Error sending OTP:', error);

            // Specific error messages
            if (error.message?.includes('DND') || error.code === 702) {
              setOtpError('Number is on DND. Please try voice call or WhatsApp.');
            } else if (error.message?.includes('balance')) {
              setOtpError('Service temporarily unavailable. Please try again later.');
            } else {
              setOtpError('Failed to send OTP. Please try a different method.');
            }

            setIsSendingOtp(false);
            reject(error);
          }
        );
      });

    } catch (error) {
      console.error('Error in sendVerificationCode:', error);
      setOtpError(error.message || 'Failed to send OTP. Please check your phone number.');
      setIsSendingOtp(false);
      throw error;
    }
  };

  // Verify OTP via Msg91
  const verifyCode = async (phoneNumber, code) => {
    try {
      setIsVerifyingOtp(true);
      setOtpError('');

      // Wait for SDK to be ready
      await waitForMsg91();

      // Format phone number for Msg91
      const formattedNumber = formatPhoneNumber(phoneNumber);

      return new Promise((resolve, reject) => {
        window.verifyOtp(
          code,
          async (data) => {
            console.log('OTP verified successfully:', data);

            try {
              const response = await axios.post(`${API_BASE_URL}/auth/msg91/create-session`, {
                phoneNumber: formattedNumber
              });

              if (response.data.user && response.data.sessionToken) {
                localStorage.setItem('sessionToken', response.data.sessionToken);
                localStorage.setItem('user', JSON.stringify(response.data.user));
                setSessionToken(response.data.sessionToken);
                setIsVerifyingOtp(false);
                setStep(3);
                resolve(response.data);
              }
            } catch (error) {
              console.error('Error creating session:', error);
              setOtpError('Failed to create session. Please try again.');
              setIsVerifyingOtp(false);
              reject(error);
            }
          },
          (error) => {
            console.error('Error verifying OTP:', error);
            setOtpError('Invalid OTP. Please try again.');
            setIsVerifyingOtp(false);
            reject(error);
          }
        );
      });

    } catch (error) {
      console.error('Error in verifyCode:', error);
      setOtpError('Verification service not ready. Please try again.');
      setIsVerifyingOtp(false);
      throw error;
    }
  };

  // FIXED: Resend OTP with proper channel validation
  const resendVerificationCode = async (phoneNumber, channel = 'SMS') => {
    try {
      setIsSendingOtp(true);
      setOtpError('');

      // Validate channel
      const validChannels = Object.keys(CHANNELS);
      if (!validChannels.includes(channel)) {
        throw new Error(`Invalid channel: ${channel}. Valid channels are: ${validChannels.join(', ')}`);
      }

      // Wait for SDK to be ready
      await waitForMsg91();

      // Format phone number for Msg91
      const formattedNumber = formatPhoneNumber(phoneNumber);
      const channelParam = CHANNELS[channel];

      return new Promise((resolve, reject) => {
        window.retryOtp(
          channelParam,
          (data) => {
            console.log(`OTP resent successfully via channel ${channel}:`, data);
            setLastTransactionId(data.message);
            setIsSendingOtp(false);
            setOtpTimer(120);
            setCanResendOtp(false);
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

            setOtpError(errorMessages[channel] || 'Failed to resend OTP. Please try again.');
            setIsSendingOtp(false);
            reject(error);
          }
        );
      });

    } catch (error) {
      console.error('Error in resendVerificationCode:', error);
      setOtpError(error.message || 'Failed to resend OTP. Please try again.');
      setIsSendingOtp(false);
      throw error;
    }
  };

  // Save booking to server
  const saveBookingToServer = async (bookingData) => {
    try {
      setLoading(true);
      setApiError('');

      const sessionToken = localStorage.getItem('sessionToken');

      // Prepare time data based on selection type
      const timeData = {
        timeSlotType: bookingData.timeSlotType,
        time: bookingData.time
      };

      const response = await axios.post(`${API_BASE_URL}/bookings`, {
        name: bookingData.name,
        phone: bookingData.phone,
        date: bookingData.date.toISOString().split('T')[0],
        ...timeData,
        serviceType: bookingData.serviceType,
        occasion: bookingData.occasion,
        salonId: bookingData.salonId
      }, {
        headers: {
          'Authorization': `Bearer ${sessionToken}`
        }
      });

      return response.data;
    } catch (error) {
      console.error('Error saving booking:', error);
      setApiError(error.response?.data?.error || 'Failed to save booking. Please try again.');
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Helper function to check if two dates are the same day
  const isSameDay = (date1, date2) => {
    return (
      date1.getDate() === date2.getDate() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getFullYear() === date2.getFullYear()
    );
  };

  const validateDateTime = (date, time, minTimeFunc) => {
    const errors = {};

    if (!date) {
      errors.date = 'Please select a date';
      return errors;
    }

    if (!time) {
      errors.time = 'Please select a time';
      return errors;
    }

    // Parse the time string
    const [hours, minutes] = time.split(':').map(Number);

    // Check if time parsing was successful
    if (isNaN(hours) || isNaN(minutes)) {
      errors.time = 'Invalid time format';
      return errors;
    }

    // Create the selected datetime
    const selectedDateTime = new Date(date);
    selectedDateTime.setHours(hours, minutes, 0, 0);
    console.log('selectedDateTime: ', selectedDateTime);

    const now = new Date();

    // Check if the selected datetime is at least 2 hours from now
    const twoHoursFromNow = new Date(now.getTime() + 2 * 60 * 60 * 1000);

    if (selectedDateTime <= twoHoursFromNow) {
      errors.time = 'Please select a time at least 2 hours from now';
      return errors;
    }

    // Check business hours (8 AM - 6 PM)
    if (hours < 8 || (hours === 18 && minutes > 0) || hours > 18) {
      errors.time = 'Appointments are available between 8 AM and 6 PM only';
      return errors
    }

    return errors;
  };

  const isWeekday = (date) => {
    const day = date.getDay();
    return day !== 0 && day !== 7; // Disable sunday
  };

  const filterPassedTime = (time) => {
    if (!minTime) return true;

    const selectedDate = new Date(formData.date);
    const currentTime = new Date(selectedDate);
    const [hours, minutes] = time.split(':').map(Number);
    currentTime.setHours(hours, minutes, 0, 0);

    // Check if time is after minimum time and within business hours
    return currentTime >= minTime && hours >= 8 && hours < 18;
  };

  // FIXED: Simplified time validation
  const validateTime = (time) => {
    if (!time || !formData.date) return;

    const timeErrors = validateDateTime(formData.date, time, getMinTime());

    if (timeErrors.time) {
      setErrors(prev => ({
        ...prev,
        time: timeErrors.time
      }));
      return false;
    } else {
      setErrors(prev => ({ ...prev, time: '' }));
      return true;
    }
  };


  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    } else if (formData.name.trim().length < 2 || formData.name.trim().length > 50) {
      newErrors.name = 'Name must be 2-50 characters';
    }

    // Phone validation
    const phoneRegex = /^[+]?[0-9]{10,15}$/;
    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone is required';
    } else if (!phoneRegex.test(formData.phone.trim())) {
      newErrors.phone = 'Invalid phone number format (10-15 digits)';
    }

    if (!formData.salonId) {
      newErrors.salonId = 'Salon ID is missing. Please use a valid booking link.';
    }

    // Date validation - allow today but not past dates
    const selectedDate = new Date(formData.date);
    selectedDate.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (!formData.date || selectedDate < today) {
      console.log(selectedDate, today, selectedDate < today);
      newErrors.date = 'Please select a future date';
    }

    // TIME VALIDATION - This is the key fix
    if (!formData.time) {
      newErrors.time = 'Time is required';
    } else {
      const timeErrors = validateDateTime(formData.date, formData.time, getMinTime);
      if (timeErrors.time) {
        newErrors.time = timeErrors.time;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };


  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleTimeChange = (time) => {
    console.log('Time changed to:', time);

    // Ensure time is always a string for the TimePicker
    const timeString = typeof time === 'string' ? time :
      time instanceof Date ? time.toTimeString().slice(0, 5) : '10:00';

    setFormData(prev => ({
      ...prev,
      time: timeString
    }));

    // Clear previous time errors immediately
    setErrors(prev => ({ ...prev, time: '' }));

    // Validate after a short delay to avoid validation during user typing
    setTimeout(() => {
      validateTime(timeString);
    }, 100);
  };

  // FIXED: Date change handler - reset time if invalid for new date
  const handleDateChange = (date) => {
    const previousDate = formData.date;
    setFormData(prev => ({ ...prev, date }));
    setErrors(prev => ({ ...prev, date: '' }));

    // If date changed, check if current time is still valid
    if (previousDate.toDateString() !== date.toDateString()) {
      setTimeout(() => {
        if (!validateTime(formData.time)) {
          // If time is invalid for new date, reset to a safe default
          const defaultTime = getDefaultTime().toTimeString().slice(0, 5);
          setFormData(prev => ({ ...prev, time: defaultTime }));
        }
      }, 50);
    }
  };


  const handleTimeSlotTypeChange = (type) => {
    setFormData(prev => ({
      ...prev,
      timeSlotType: type
    }));
  };

  const handleGoogleSuccess = (response) => {
    const userData = jwtDecode(response.credential);
    setUser(userData);
    console.log('Logged in user:', userData);
  };

  const handleGoogleFailure = () => {
    console.log('Google login failed');
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('sessionToken');
    localStorage.removeItem('user');
    setSessionToken('');
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      if (!msg91Loaded && msg91Loading) {
        setOtpError('Loading verification service...');
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      await sendVerificationCode(formData.phone);
      setStep(2);
    } catch (error) {
      console.error('Failed to send OTP:', error);
      // Error is already set in sendVerificationCode
    }
  };

  const handleVerifyOTP = async () => {
    if (otp.length !== 6) {
      setOtpError('Please enter a valid 6-digit OTP');
      return;
    }

    try {
      await verifyCode(formData.phone, otp);
    } catch (error) {
      console.error('OTP verification failed:', error);
    }
  };

  const handleResendOTP = async (channel = 'SMS') => {
    try {
      setOtp('');
      setOtpError('');
      await resendVerificationCode(formData.phone, channel);
    } catch (error) {
      console.error('Failed to resend OTP:', error);
    }
  };

  const handleAddToCalendar = async () => {
    if (!user) {
      alert('Please sign in with Google first');
      return;
    }

    try {
      const event = {
        summary: `Appointment for ${formData.serviceType} at ${salonName}`,
        description: `Service: ${formData.serviceType}\nOccasion: ${formData.occasion}\nClient: ${formData.name}\nSalon: ${salonName}\nSalon Phone: ${salonDetails?.phone || 'N/A'}\nTime Preference: ${formData.timeSlotType === 'flexible' ? 'Flexible around ' + formData.time : 'Specific time: ' + formData.time}`,
        start: {
          dateTime: new Date(
            formData.date.getFullYear(),
            formData.date.getMonth(),
            formData.date.getDate(),
            parseInt(formData.time.split(':')[0]),
            parseInt(formData.time.split(':')[1])
          ).toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
        },
        end: {
          dateTime: new Date(
            formData.date.getFullYear(),
            formData.date.getMonth(),
            formData.date.getDate(),
            parseInt(formData.time.split(':')[0]) + 1,
            parseInt(formData.time.split(':')[1])
          ).toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
        }
      };

      const response = await gapi.client.calendar.events.insert({
        calendarId: CALENDAR_ID,
        resource: event
      });

      console.log('Event created:', response.result.htmlLink);
      await completeBooking(response.result.htmlLink);
    } catch (error) {
      console.error('Error adding to calendar:', error);
    }
  };

  const completeBooking = async (calendarLink = null) => {
    try {
      const response = await saveBookingToServer(formData);
      setBookingId(response.id);
      setSubmitted(true);
      setStep(4);
    } catch (error) {
      console.error('Booking failed:', error);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // OTP Step Component
  const renderOTPStep = () => (
    <div className="otp-step">
      <h2>OTP Verification</h2>
      <p>We've sent a 6-digit code to {formData.phone}. Please enter it below:</p>

      {(msg91Loading || !hcaptchaLoaded) && (
        <div className="sdk-loading">
          <p>Loading verification service{hcaptchaLoaded ? '' : ' (including security check)'}...</p>
        </div>
      )}

      <OtpInput
        value={otp}
        onChange={setOtp}
        numInputs={6}
        renderSeparator={<span>-</span>}
        renderInput={(props) => (
          <input
            {...props}
            inputMode="numeric"
            pattern="[0-9]*"
            onKeyDown={(e) => {
              // Allow only numeric keys and common control keys
              if (!/^[0-9]$|^Backspace$|^Delete$|^ArrowLeft$|^ArrowRight$|^Tab$/.test(e.key)) {
                e.preventDefault();
              }
            }}
          />
        )}
        inputStyle={{
          width: '2.5rem',
          height: '2.5rem',
          margin: '0 0.5rem',
          fontSize: '1rem',
          padding: '0px',
          borderRadius: '4px',
          border: '1px solid #ccc'
        }}
      />

      {otpError && <div className="error-message">{otpError}</div>}

      <div className="timer" class="whitelabel">
        <p>Time remaining: {formatTime(otpTimer)}</p>
      </div>

      <div className="button-group">
        <button onClick={handleVerifyOTP} disabled={isVerifyingOtp || !msg91Loaded} className="primary-btn">
          {isVerifyingOtp ? 'Verifying...' : (msg91Loaded ? 'Confirm OTP' : 'Loading...')}
        </button>

        <button onClick={() => setStep(1)} className="secondary-btn">
          Back
        </button>
      </div>

      <div className="resend-options">
        <p>Didn't receive code?</p>
        <button
          onClick={() => handleResendOTP('SMS')}
          disabled={!canResendOtp || isSendingOtp || !msg91Loaded}
          className={!canResendOtp ? 'disabled' : ''}
        >
          {isSendingOtp ? 'Resending...' : (msg91Loaded ? 'Resend via SMS' : 'Loading...')}
        </button>

        <div className="channel-buttons">

          <button onClick={() => handleResendOTP('WHATSAPP')} disabled={isSendingOtp || !msg91Loaded}>
            {isSendingOtp ? 'Sending...' : (msg91Loaded ? 'Resend via WhatsApp' : 'Loading...')}
          </button>
        </div>

        {/* Debug info for development */}
        {process.env.NODE_ENV === 'development' && lastTransactionId && (
          <div className="debug-info" style={{ fontSize: '12px', color: '#666', marginTop: '10px' }}>
            <p>Transaction ID: {lastTransactionId}</p>
            <p>Phone: {formatPhoneNumber(formData.phone)}</p>
          </div>
        )}
      </div>
    </div>
  );

  // Form Step Component
  const renderFormStep = () => (
    <form onSubmit={handleSubmitForm}>
      {salonError && (
        <div className="error-banner">
          {salonError}
        </div>
      )}

      {salonDetails && (
        <div className="salon-info-preview">
          <h3>Booking at: {salonDetails.salonName || salonIdFromUrl}</h3>
          {salonDetails.address && <p>{salonDetails.address}</p>}
          {salonDetails.phone && <p>Phone: {salonDetails.phone}</p>}
        </div>
      )}

      <div className="form-group">
        <label htmlFor="name" class="whitelabel">Full Name:</label>
        <input
          type="text"
          id="name"
          name="name"
          value={formData.name}
          onChange={handleChange}
          className={errors.name ? 'error' : ''}
        />
        {errors.name && <span className="error-message">{errors.name}</span>}
      </div>

      <div className="form-group">
        <label htmlFor="phone" class="whitelabel">Phone Number:</label>
        <input
          type="tel"
          id="phone"
          name="phone"
          value={formData.phone}
          onChange={handleChange}
          placeholder="+91XXXXXXXXXX or 91XXXXXXXXXX or XXXXXXXXXX"
          className={errors.phone ? 'error' : ''}
        />
        {errors.phone && <span className="error-message">{errors.phone}</span>}
      </div>

      <div className="datetime-container">
        <div className="datetime-group">
          <label class="whitelabel">Date of Appointment:</label>
          <DatePicker
            selected={formData.date}
            onChange={handleDateChange}
            minDate={new Date()}
            dateFormat="MMMM d, yyyy"
            className={errors.date ? 'error' : ''}
          />
          {errors.date && <span className="error-message">{errors.date}</span>}
        </div>

        <div className="datetime-group">
          <label class="whitelabel">Time of Appointment:</label>
          <TimePicker
            onChange={handleTimeChange}
            value={formData.time} // Always use string value
            disableClock={true}
            className={errors.time ? 'error' : ''}
            disabled={!formData.date}
            minTime={getMinTime()}
            maxTime={getMaxTime()}
            format="h:mm a"
            clearIcon={null}
            required
          />
          {errors.time && <span className="error-message">{errors.time}</span>}
        </div>
      </div>

      <div className="time-slot-preference">
        <label class="whitelabel">Time Preference:</label>
        <div className="radio-options">
          <label className="radio-option">
            <input
              type="radio"
              name="timeSlotType"
              value="flexible"
              checked={formData.timeSlotType === 'flexible'}
              onChange={() => handleTimeSlotTypeChange('flexible')}
            />
            <span>Flexible around this time (salon may adjust slightly)</span>
          </label>

          <label className="radio-option">
            <input
              type="radio"
              name="timeSlotType"
              value="specific"
              checked={formData.timeSlotType === 'specific'}
              onChange={() => handleTimeSlotTypeChange('specific')}
            />
            <span>Specific time (must be at this exact time)</span>
          </label>
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="serviceType" class="whitelabel">Service Type:</label>
        <select
          id="serviceType"
          name="serviceType"
          value={formData.serviceType}
          onChange={handleChange}
        >
          {serviceTypes.map((service) => (
            <option key={service.value} value={service.value}>
              {service.label}
            </option>
          ))}
        </select>
      </div>

      <div className="form-group">
        <label htmlFor="occasion" class="whitelabel">Occasion:</label>
        <select
          id="occasion"
          name="occasion"
          value={formData.occasion}
          onChange={handleChange}
        >
          {occasions.map((occasion) => (
            <option key={occasion.value} value={occasion.value}>
              {occasion.label}
            </option>
          ))}
        </select>
      </div>

      <div className="form-group">
        <label htmlFor="salonId" class="whitelabel">Salon ID:</label>
        <input
          type="text"
          id="salonId"
          name="salonId"
          value={formData.salonId}
          onChange={handleChange}
          disabled
          className={errors.salonId ? 'error' : ''}
        />
        {errors.salonId && <span className="error-message">{errors.salonId}</span>}
      </div>

      <button type="submit" disabled={msg91Loading || !hcaptchaLoaded}>
        {msg91Loading || !hcaptchaLoaded ? 'Loading Verification...' : 'Send OTP'}
      </button>
    </form>
  );

  // Confirmation Step Component
  const renderConfirmationStep = () => (
    <div className="confirmation-step">
      <h2>Confirm Your Booking</h2>

      <div className="booking-summary">
        <h3>Booking Summary</h3>
        <p><strong>Name:</strong> {formData.name}</p>
        <p><strong>Phone:</strong> {formData.phone}</p>
        <p><strong>Date:</strong> {formData.date.toDateString()}</p>
        <p><strong>Time:</strong> {formData.time}</p>
        <p><strong>Time Preference:</strong> {formData.timeSlotType === 'flexible'
          ? 'Flexible around this time'
          : 'Specific time'}</p>
        <p><strong>Service:</strong> {serviceTypes.find(s => s.value === formData.serviceType)?.label}</p>
        <p><strong>Occasion:</strong> {occasions.find(o => o.value === formData.occasion)?.label}</p>
        <p><strong>Salon:</strong> {salonName}</p>
      </div>

      {!user && (
        <div className="google-signin-section">
          <p>Sign in with Google to add this appointment to your calendar:</p>
          <GoogleLogin
            onSuccess={handleGoogleSuccess}
            onError={handleGoogleFailure}
            useOneTap
          />
        </div>
      )}

      {user && (
        <div className="user-info">
          <p>Signed in as: {user.name}</p>
          <button onClick={handleLogout}>Sign Out</button>
        </div>
      )}

      <div className="button-group">
        <button onClick={() => setStep(1)}>Edit Booking</button>
        {user ? (
          <button onClick={handleAddToCalendar}>
            {loading ? 'Saving...' : 'Add to Calendar & Complete Booking'}
          </button>
        ) : (
          <button onClick={completeBooking} style={{ backgroundColor: loading ? '#cccccc' : '#22c55e' }}>
            {loading ? 'Saving...' : 'Confirm Booking'}
          </button>
        )}
      </div>

      {apiError && <div className="error-message">{apiError}</div>}
    </div>
  );

  // Success Step Component
  const renderSuccessStep = () => (
    <div className="success-step">
      <h2>Booking Confirmed!</h2>
      <div className="success-icon">✓</div>
      <p>Your appointment has been successfully booked.</p>

      <div className="booking-details">
        <h3>Booking Details</h3>
        <p><strong>Booking ID:</strong> {bookingId}</p>
        <p><strong>Name:</strong> {formData.name}</p>
        <p><strong>Date:</strong> {formData.date.toDateString()}</p>
        <p><strong>Time:</strong> {formData.time}</p>
        <p><strong>Service:</strong> {serviceTypes.find(s => s.value === formData.serviceType)?.label}</p>
        <p><strong>Salon:</strong> {salonName}</p>
      </div>

      <div className="next-steps">
        <h3>What's Next?</h3>
        <ul>
          <li>You will receive a confirmation message shortly</li>
          <li>The salon will contact you if there are any changes</li>
          <li>Please arrive 5-10 minutes before your appointment</li>
        </ul>
      </div>

      <button onClick={() => window.location.reload()}>Book Another Appointment</button>
    </div>
  );

  return (
    <GoogleOAuthProvider clientId={CLIENT_ID}>
      <div className="booking-app">
        <header className="app-header">
          <h1>Salon Booking</h1>
          <p>Book your appointment at {salonName}</p>
        </header>

        <main className="app-main">
          {step === 1 && renderFormStep()}
          {step === 2 && renderOTPStep()}
          {step === 3 && renderConfirmationStep()}
          {step === 4 && renderSuccessStep()}
        </main>

        <footer className="app-footer">
          <p>© 2024 Salon Booking System. All rights reserved.</p>
        </footer>
      </div>
    </GoogleOAuthProvider>
  );
}

export default BookingApp;

