
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './SubscriptionPayments.css';

const API_BASE_URL = 'https://api.tyds.in';

// Subscription plans configuration
const SUBSCRIPTION_PLANS = [
  {
    id: 'basic',
    name: 'Basic Plan',
    price: 999,
    duration: 'month',
    features: [
      'Up to 50 bookings per month',
      'Basic customer management',
      'Email support',
      'Standard reporting'
    ],
    description: 'Perfect for small salons getting started'
  },
  {
    id: 'professional',
    name: 'Professional Plan',
    price: 2499,
    duration: 'month',
    features: [
      'Unlimited bookings',
      'Advanced customer management',
      'WhatsApp notifications',
      'Advanced analytics',
      'Priority support',
      'Custom branding'
    ],
    description: 'Ideal for growing salons with more features'
  },
  {
    id: 'enterprise',
    name: 'Enterprise Plan',
    price: 4999,
    duration: 'month',
    features: [
      'Unlimited everything',
      'Multi-location support',
      'Dedicated account manager',
      'API access',
      'Custom integrations',
      '24/7 premium support'
    ],
    description: 'For large salons with multiple locations'
  }
];

function SubscriptionPayments({ salonId, salonDetails }) {
  const [currentPlan, setCurrentPlan] = useState(null);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // Fetch current subscription and payment history
  const fetchSubscriptionData = async () => {
    if (!salonId) return;
    
    setIsLoading(true);
    try {
      // Fetch current subscription
      const subscriptionResponse = await axios.get(
        `${API_BASE_URL}/subscriptions/salon/${salonId}`
      );
      setCurrentPlan(subscriptionResponse.data);

      // Fetch payment history
      const paymentsResponse = await axios.get(
        `${API_BASE_URL}/payments/subscription/salon/${salonId}`
      );
      setPaymentHistory(paymentsResponse.data);
    } catch (error) {
      console.error('Error fetching subscription data:', error);
      if (error.response?.status === 404) {
        // No subscription found - this is normal for new salons
        setCurrentPlan(null);
      } else {
        setError('Failed to fetch subscription data');
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscriptionData();
  }, [salonId]);

  const handlePlanSelection = (plan) => {
    setSelectedPlan(plan);
    setShowPaymentModal(true);
  };

  const createSubscriptionPayment = async () => {
    if (!selectedPlan) return;

    setIsLoading(true);
    try {
      const payload = {
        salon_id: salonId,
        plan_id: selectedPlan.id,
        amount: selectedPlan.price,
        currency: 'INR',
        customer_name: salonDetails.salonName,
        customer_phone: salonDetails.phone,
        customer_email: '', // You might want to add email to salon details
        purpose: `Subscription - ${selectedPlan.name}`
      };

      const response = await axios.post(
        `${API_BASE_URL}/payments/create-subscription-link`,
        payload
      );

      if (response.data.success) {
        // Redirect to payment page or show payment link
        window.open(response.data.link_url, '_blank');
        setShowPaymentModal(false);
        alert('Payment link created! Complete the payment to activate your subscription.');
      }
    } catch (error) {
      console.error('Error creating subscription payment:', error);
      setError(error.response?.data?.message || 'Failed to create payment link');
    } finally {
      setIsLoading(false);
    }
  };

  const cancelSubscription = async () => {
    if (!window.confirm('Are you sure you want to cancel your subscription?')) {
      return;
    }

    try {
      await axios.post(`${API_BASE_URL}/subscriptions/cancel`, {
        salon_id: salonId
      });
      
      alert('Subscription cancelled successfully. It will remain active until the end of the current billing period.');
      fetchSubscriptionData(); // Refresh data
    } catch (error) {
      console.error('Error cancelling subscription:', error);
      setError('Failed to cancel subscription');
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(amount);
  };

  const getDaysRemaining = (endDate) => {
    const end = new Date(endDate);
    const today = new Date();
    const diffTime = end - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  };

  return (
    <div className="subscription-payments-container">
      <div className="subscription-header">
        <h2>Subscription Management</h2>
        <p>Manage your salon's subscription plan and payments</p>
      </div>

      {/* Current Subscription */}
      <div className="current-subscription-section">
        <h3>Current Plan</h3>
        {isLoading ? (
          <div className="loading">Loading subscription details...</div>
        ) : currentPlan ? (
          <div className="current-plan-card">
            <div className="plan-info">
              <h4>{currentPlan.plan_name}</h4>
              <p className="plan-price">
                {formatCurrency(currentPlan.amount)}/{currentPlan.billing_period}
              </p>
              <p className="plan-status">
                Status: <span className={`status-${currentPlan.status.toLowerCase()}`}>
                  {currentPlan.status}
                </span>
              </p>
              {currentPlan.end_date && (
                <p className="plan-expiry">
                  {currentPlan.status === 'ACTIVE' ? 'Renews' : 'Expires'} on: {formatDate(currentPlan.end_date)}
                  {currentPlan.status === 'ACTIVE' && (
                    <span> ({getDaysRemaining(currentPlan.end_date)} days remaining)</span>
                  )}
                </p>
              )}
            </div>
            <div className="plan-actions">
              {currentPlan.status === 'ACTIVE' && (
                <button 
                  className="btn-danger"
                  onClick={cancelSubscription}
                >
                  Cancel Subscription
                </button>
              )}
              {currentPlan.status === 'EXPIRED' && (
                <button 
                  className="btn-primary"
                  onClick={() => setShowPaymentModal(true)}
                >
                  Renew Subscription
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="no-subscription">
            <p>No active subscription. Choose a plan to get started.</p>
          </div>
        )}
      </div>

      {/* Available Plans */}
      <div className="available-plans-section">
        <h3>Available Plans</h3>
        <div className="plans-grid">
          {SUBSCRIPTION_PLANS.map(plan => (
            <div key={plan.id} className="plan-card">
              <div className="plan-header">
                <h4>{plan.name}</h4>
                <p className="plan-price">
                  {formatCurrency(plan.price)}<span>/{plan.duration}</span>
                </p>
                <p className="plan-description">{plan.description}</p>
              </div>
              
              <div className="plan-features">
                <ul>
                  {plan.features.map((feature, index) => (
                    <li key={index}>✓ {feature}</li>
                  ))}
                </ul>
              </div>

              <div className="plan-actions">
                <button 
                  className="btn-primary"
                  onClick={() => handlePlanSelection(plan)}
                  disabled={currentPlan?.plan_id === plan.id && currentPlan?.status === 'ACTIVE'}
                >
                  {currentPlan?.plan_id === plan.id && currentPlan?.status === 'ACTIVE' 
                    ? 'Current Plan' 
                    : 'Choose Plan'
                  }
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Payment History */}
      <div className="payment-history-section">
        <h3>Payment History</h3>
        {paymentHistory.length === 0 ? (
          <div className="no-payments">
            No payment history found.
          </div>
        ) : (
          <table className="payments-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Plan</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Payment ID</th>
              </tr>
            </thead>
            <tbody>
              {paymentHistory.map(payment => (
                <tr key={payment.id}>
                  <td>{formatDate(payment.created_at)}</td>
                  <td>{payment.plan_name}</td>
                  <td>{formatCurrency(payment.amount)}</td>
                  <td>
                    <span className={`status-${payment.status.toLowerCase()}`}>
                      {payment.status}
                    </span>
                  </td>
                  <td className="payment-id">{payment.payment_id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Payment Modal */}
      {showPaymentModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Subscribe to {selectedPlan?.name}</h3>
              <button 
                className="modal-close"
                onClick={() => setShowPaymentModal(false)}
              >
                ×
              </button>
            </div>

            <div className="modal-body">
              <div className="plan-summary">
                <h4>{selectedPlan?.name}</h4>
                <p className="price">{formatCurrency(selectedPlan?.price)}/month</p>
                <p className="description">{selectedPlan?.description}</p>
              </div>

              <div className="payment-details">
                <h4>Payment Details</h4>
                <p>You will be redirected to a secure payment page to complete your subscription.</p>
                <p className="note">
                  💡 Your subscription will auto-renew each month until cancelled.
                </p>
              </div>

              {error && <div className="error-message">{error}</div>}

              <div className="modal-actions">
                <button 
                  className="btn-secondary"
                  onClick={() => setShowPaymentModal(false)}
                >
                  Cancel
                </button>
                <button 
                  className="btn-primary"
                  onClick={createSubscriptionPayment}
                  disabled={isLoading}
                >
                  {isLoading ? 'Processing...' : 'Proceed to Payment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SubscriptionPayments;
