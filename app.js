/**
 * BANK DETAILS VERIFICATION — frontend logic
 * -------------------------------------------
 * Set API_URL to your deployed Apps Script Web App URL
 * (Deploy > New deployment > Web app > copy the "/exec" URL).
 */
const API_URL = 'https://script.google.com/macros/s/AKfycbzZPU0ILht576ujXFuVU6eqWhu_t9BxvHcyCHQAsVcCk58jqixhLEDfIwUopJpuHOt-1Q/exec';

const app = document.getElementById('app');

/** The only piece of identifying info in the URL is the token — never an ID. */
function getToken() {
  const params = new URLSearchParams(window.location.search);
  return params.get('token');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str == null ? '' : str;
  return div.innerHTML;
}

async function apiGet(token) {
  const res = await fetch(`${API_URL}?token=${encodeURIComponent(token)}`);
  return res.json();
}

/**
 * Apps Script Web Apps don't send CORS headers for a JSON-typed POST,
 * which makes the browser send a preflight OPTIONS request that Apps
 * Script can't answer. Sending the body as text/plain avoids the
 * preflight entirely — Code.gs still parses it as JSON on arrival.
 */
async function apiPost(payload) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

function statusBadge(status) {
  const cls = status.startsWith('Edited') ? 'status-Edited' : `status-${status}`;
  return `<span class="status-badge ${cls}">${escapeHtml(status)}</span>`;
}

function renderError(message) {
  app.innerHTML = `
    <h1>Verification Link</h1>
    <p class="error">${escapeHtml(message)}</p>
  `;
}

function renderLoading() {
  app.innerHTML = `<p class="loading">Loading your verification details…</p>`;
}

function renderResult(kind, title, message) {
  const cls = kind === 'approved' ? 'success' : 'pending-review';
  const icon = kind === 'approved' ? '✓' : '↻';
  app.innerHTML = `
    <div class="result ${cls}">
      <div class="icon">${icon}</div>
      <h1>${escapeHtml(title)}</h1>
      <p class="subtitle">${escapeHtml(message)}</p>
    </div>
  `;
}

function renderDetails(record, token) {
  app.innerHTML = `
    <h1>Verify Your Bank Details</h1>
    <p class="subtitle">${escapeHtml(record.client)}, please confirm the account information below is correct.</p>
    ${statusBadge(record.status)}

    <div id="viewMode">
      <div class="field"><label>Bank</label><div class="value">${escapeHtml(record.bank)}</div></div>
      <div class="field"><label>Account Name</label><div class="value">${escapeHtml(record.accountName)}</div></div>
      <div class="field"><label>Account Number</label><div class="value">${escapeHtml(record.accountNumber)}</div></div>
      <div class="field"><label>Branch</label><div class="value">${escapeHtml(record.branch)}</div></div>

      <div class="actions">
        <button class="btn-approve" id="approveBtn">✓ Approve</button>
        <button class="btn-edit" id="editBtn">✎ Edit</button>
      </div>
    </div>

    <div id="editMode" style="display:none;">
      <div class="field"><label>Bank</label><input id="f-bank" value="${escapeHtml(record.bank)}" /></div>
      <div class="field"><label>Account Name</label><input id="f-accountName" value="${escapeHtml(record.accountName)}" /></div>
      <div class="field"><label>Account Number</label><input id="f-accountNumber" value="${escapeHtml(record.accountNumber)}" /></div>
      <div class="field"><label>Branch</label><input id="f-branch" value="${escapeHtml(record.branch)}" /></div>

      <div class="actions">
        <button class="btn-submit" id="submitBtn">Submit Changes</button>
        <button class="btn-cancel" id="cancelBtn">Cancel</button>
      </div>
    </div>

    <p class="footnote">If any of this looks unfamiliar, don't approve it — contact us directly instead.</p>
  `;

  document.getElementById('approveBtn').addEventListener('click', () => handleApprove(token));
  document.getElementById('editBtn').addEventListener('click', () => {
    document.getElementById('viewMode').style.display = 'none';
    document.getElementById('editMode').style.display = 'block';
  });
  document.getElementById('cancelBtn').addEventListener('click', () => {
    document.getElementById('editMode').style.display = 'none';
    document.getElementById('viewMode').style.display = 'block';
  });
  document.getElementById('submitBtn').addEventListener('click', () => handleSubmitEdit(token));
}

async function handleApprove(token) {
  const btn = document.getElementById('approveBtn');
  btn.disabled = true;
  btn.textContent = 'Approving…';

  const res = await apiPost({ token, action: 'APPROVE' });

  if (!res.success) {
    renderError(res.error || 'Something went wrong. Please try again.');
    return;
  }

  renderResult(
    'approved',
    'Details Approved',
    'Thank you — your bank details have been verified and recorded.'
  );
}

async function handleSubmitEdit(token) {
  const btn = document.getElementById('submitBtn');
  btn.disabled = true;
  btn.textContent = 'Submitting…';

  const payload = {
    token,
    action: 'EDIT',
    bank: document.getElementById('f-bank').value.trim(),
    accountName: document.getElementById('f-accountName').value.trim(),
    accountNumber: document.getElementById('f-accountNumber').value.trim(),
    branch: document.getElementById('f-branch').value.trim()
  };

  const res = await apiPost(payload);

  if (!res.success) {
    renderError(res.error || 'Something went wrong. Please try again.');
    return;
  }

  renderResult(
    'pending-review',
    'Changes Submitted',
    'Your updated details have been sent for internal review before they take effect.'
  );
}

async function init() {
  const token = getToken();
  if (!token) {
    renderError('This link is missing a verification token. Please use the link you were sent.');
    return;
  }

  renderLoading();

  const res = await apiGet(token);
  if (!res.success) {
    renderError(res.error || 'Invalid or expired verification link.');
    return;
  }

  if (res.status === 'Approved' || res.status.startsWith('Edited')) {
    renderResult(
      res.status === 'Approved' ? 'approved' : 'pending-review',
      res.status === 'Approved' ? 'Already Approved' : 'Already Submitted',
      `This record's current status is "${res.status}". If this isn't right, please contact us directly.`
    );
    return;
  }

  renderDetails(res, token);
}

init();
