import axios from 'axios';
import crypto from 'node:crypto';
import { Resource } from 'sst';

// Per EPS Merchant API Integration Guide v0.5 (Jan 2024).
const BASE_URL = 'https://pgapi.eps.com.bd/v1';

function eps() {
  return {
    merchantId: Resource.EpsMerchantId.value,
    storeId:    Resource.EpsStoreId.value,
    username:   Resource.EpsUsername.value,
    password:   Resource.EpsPassword.value,
    hashKey:    Resource.EpsHashKey.value,
  };
}

// Spec mechanism: HMAC-SHA512 keyed with HashKey (UTF-8), data = the per-API
// key (userName / merchantTransactionId / EPSTransactionId), output base64.
function makeXHash(dataKey) {
  return crypto
    .createHmac('sha512', Buffer.from(eps().hashKey, 'utf8'))
    .update(String(dataKey), 'utf8')
    .digest('base64');
}

let cachedToken = null;
let cachedTokenExpiresAt = 0;
function invalidateToken() { cachedToken = null; cachedTokenExpiresAt = 0; }

async function getToken() {
  if (cachedToken && Date.now() < cachedTokenExpiresAt - 60_000) return cachedToken;
  const { username, password } = eps();
  const url = `${BASE_URL}/Auth/GetToken`;
  let data;
  try {
    const r = await axios.post(
      url,
      { userName: username, password },
      {
        headers: { 'x-hash': makeXHash(username), 'Content-Type': 'application/json' },
        timeout: 15000,
      }
    );
    data = r.data;
  } catch (err) {
    console.error('[eps GetToken]', url, '→', err.response?.status, err.response?.data || err.message);
    throw err;
  }
  if (!data?.token) {
    throw new Error(`EPS GetToken failed: ${data?.errorMessage || JSON.stringify(data)}`);
  }
  cachedToken = data.token;
  cachedTokenExpiresAt = data.expireDate
    ? new Date(data.expireDate).getTime()
    : Date.now() + 30 * 60_000;
  return cachedToken;
}

export async function initPayment({ orderId, txnId, amount, customer, productName, urls }) {
  // Auto-retry once on auth-shaped failures (401/403/404). If our cached
  // token has been silently invalidated by EPS (their server restart, etc.),
  // a single re-auth recovers without bothering the customer.
  try {
    return await initPaymentOnce({ orderId, txnId, amount, customer, productName, urls });
  } catch (err) {
    const status = err.response?.status;
    if (status === 401 || status === 403 || status === 404) {
      console.warn('[eps init] retrying after', status, '— invalidating cached token');
      invalidateToken();
      return await initPaymentOnce({ orderId, txnId, amount, customer, productName, urls });
    }
    throw err;
  }
}

async function initPaymentOnce({ orderId, txnId, amount, customer, productName, urls }) {
  const e = eps();
  const token = await getToken();
  const body = {
    merchantId: e.merchantId,
    storeId:    e.storeId,
    CustomerOrderId: String(orderId),
    merchantTransactionId: txnId,
    transactionTypeId: 1, // Web
    totalAmount: amount,
    successUrl: urls.success,
    failUrl:    urls.fail,
    cancelUrl:  urls.cancel,
    customerName:    customer.name,
    customerEmail:   customer.email,
    customerPhone:   customer.phone,
    customerAddress: customer.address || 'N/A',
    customerCity:    'Dhaka',
    customerState:   'Dhaka',
    customerPostcode:'1212',
    customerCountry: 'BD',
    productName,
    productProfile:  'general',
    productCategory: 'Digital',
  };
  const url = `${BASE_URL}/EPSEngine/InitializeEPS`;
  let data;
  try {
    const r = await axios.post(url, body, {
      headers: {
        'x-hash': makeXHash(txnId),
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: 15000,
    });
    data = r.data;
  } catch (err) {
    console.error('[eps InitializeEPS]', url, '→', err.response?.status, err.response?.data || err.message,
      '| body:', JSON.stringify({ ...body, customerEmail: '<redacted>', customerPhone: '<redacted>' }));
    throw err;
  }
  if (!data?.RedirectURL) {
    throw new Error(`EPS init failed: ${data?.ErrorMessage || JSON.stringify(data)}`);
  }
  return {
    gatewayPageURL: data.RedirectURL,
    sessionId:      data.TransactionId,
  };
}

export async function verifyPayment({ txnId }) {
  const token = await getToken();
  const { data } = await axios.get(
    `${BASE_URL}/EPSEngine/CheckMerchantTransactionStatus`,
    {
      params: { merchantTransactionId: txnId },
      headers: {
        'x-hash': makeXHash(txnId),
        Authorization: `Bearer ${token}`,
      },
      timeout: 15000,
    }
  );
  return { valid: data?.Status === 'Success', raw: data };
}

export async function refundPayment() {
  // Not documented in v0.5 of the merchant integration guide.
  // EPS provides refunds via a separate API; wire when spec is available.
  throw new Error('EPS refund API not configured');
}

// v0.5 of the spec does not document IPN/webhooks — payment outcome is
// returned via query string on successUrl/failUrl/cancelUrl. Reject any
// unknown bodies so a misconfigured caller can't mark orders as paid.
export function verifyIpnSignature() {
  return false;
}

export function generateTxnId() {
  // Spec requires a unique, min-10-char merchantTransactionId.
  return 'CFBD' +
    Date.now().toString(36).toUpperCase() +
    crypto.randomBytes(3).toString('hex').toUpperCase();
}
