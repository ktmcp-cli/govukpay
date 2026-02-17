import axios from 'axios';
import { getConfig } from './config.js';

const BASE_URL = 'https://publicapi.payments.service.gov.uk/v1';

function getHeaders() {
  const apiKey = getConfig('apiKey');
  if (!apiKey) throw new Error('API key not configured. Run: govukpay config set --api-key <key>');
  return {
    'Authorization': `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  };
}

function handleApiError(error) {
  if (error.response) {
    const status = error.response.status;
    const data = error.response.data;
    if (status === 401) throw new Error('Authentication failed. Check your API key: govukpay config set --api-key <key>');
    if (status === 403) throw new Error('Access forbidden. Check your API key permissions.');
    if (status === 404) throw new Error('Resource not found.');
    if (status === 422) {
      const errors = data?.field_errors?.map(e => `${e.field}: ${e.code}`).join(', ') || data?.description;
      throw new Error(`Validation error: ${errors || JSON.stringify(data)}`);
    }
    if (status === 429) throw new Error('Rate limit exceeded. Please wait before retrying.');
    const message = data?.description || data?.message || JSON.stringify(data);
    throw new Error(`API Error (${status}): ${message}`);
  } else if (error.request) {
    throw new Error('No response from GOV.UK Pay API. Check your internet connection.');
  } else {
    throw error;
  }
}

async function apiRequest(method, endpoint, data = null, params = null) {
  const config = {
    method,
    url: `${BASE_URL}${endpoint}`,
    headers: getHeaders()
  };
  if (params) config.params = params;
  if (data) config.data = data;
  try {
    const response = await axios(config);
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

// Payments
export async function createPayment({ amount, reference, description, returnUrl, email, language, metadata }) {
  const body = {
    amount,
    reference,
    description,
    return_url: returnUrl,
    ...(email && { email }),
    ...(language && { language }),
    ...(metadata && { metadata })
  };
  return await apiRequest('POST', '/payments', body);
}

export async function getPayment(paymentId) {
  return await apiRequest('GET', `/payments/${paymentId}`);
}

export async function searchPayments({ reference, email, state, cardBrand, fromDate, toDate, page = 1, displaySize = 500 } = {}) {
  const params = { page, display_size: displaySize };
  if (reference) params.reference = reference;
  if (email) params.email = email;
  if (state) params.state = state;
  if (cardBrand) params.card_brand = cardBrand;
  if (fromDate) params.from_date = fromDate;
  if (toDate) params.to_date = toDate;
  return await apiRequest('GET', '/payments', null, params);
}

export async function cancelPayment(paymentId) {
  return await apiRequest('POST', `/payments/${paymentId}/cancel`);
}

export async function capturePayment(paymentId) {
  return await apiRequest('POST', `/payments/${paymentId}/capture`);
}

// Refunds
export async function createRefund(paymentId, { amount, refundAmountAvailable }) {
  const body = { amount };
  if (refundAmountAvailable !== undefined) body.refund_amount_available = refundAmountAvailable;
  return await apiRequest('POST', `/payments/${paymentId}/refunds`, body);
}

export async function getRefund(paymentId, refundId) {
  return await apiRequest('GET', `/payments/${paymentId}/refunds/${refundId}`);
}

export async function listRefunds(paymentId) {
  return await apiRequest('GET', `/payments/${paymentId}/refunds`);
}

// Disputes
export async function listDisputes({ state, fromDate, toDate, page = 1, displaySize = 500 } = {}) {
  const params = { page, display_size: displaySize };
  if (state) params.state = state;
  if (fromDate) params.from_date = fromDate;
  if (toDate) params.to_date = toDate;
  return await apiRequest('GET', '/disputes', null, params);
}

// Events
export async function getPaymentEvents(paymentId) {
  return await apiRequest('GET', `/payments/${paymentId}/events`);
}
