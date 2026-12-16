
/* BATINGAW — SECURE SERVICE REQUESTS */
(function () {
  'use strict';

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;',
    '"': '&quot;', "'": '&#39;'
  }[c]));

  async function getAdmin() {
    const sb = await window.stAugSupabaseReady;
    const { data: { user }, error } = await sb.auth.getUser();

    if (error || !user) throw new Error('Please log in again.');

    const { data: profile, error: profileError } = await sb
      .from('profiles')
      .select('id, role, full_name')
      .eq('id', user.id)
      .single();

    if (profileError) throw profileError;
    if (profile.role !== 'admin') {
      throw new Error('Administrator access only.');
    }

    return { sb, user, profile };
  }

  // PARISHIONER: Submit a service request
  window.submitParishRequest = async function (btn) {
    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Submitting...';

    try {
      const sb = await window.stAugSupabaseReady;
      const { data: { user }, error } = await sb.auth.getUser();

      if (error || !user) {
        throw new Error('Please log in using your parishioner account.');
      }

      const { data: profile, error: pe } = await sb
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();

      if (pe) throw pe;
      if (profile.role !== 'parishioner') {
        throw new Error('A parishioner account is required.');
      }

      const main = btn.closest('.wrap');
      const service = document.getElementById('requestService').value;
      const isAnointing = service === 'Anointing of the Sick';

      const file = main.querySelector('#requestProof')?.files?.[0];

      // Do not pretend that an attachment has been securely uploaded.
      if (file) {
        throw new Error(
          'Secure proof upload is not enabled yet. Please remove the attachment for now.'
        );
      }

      const paymentMethod =
        document.getElementById('requestPayment')?.value || '';
      const amount =
        document.getElementById('requestAmount')?.value.trim() || '';
      const transactionReference =
        document.getElementById('requestReference')?.value.trim() || '';
      const name =
        document.getElementById('requestName')?.value.trim() || '';
      const mobile =
        document.getElementById('requestMobile')?.value.trim() || '';
      const notes =
        main.querySelector('textarea')?.value.trim() || '';

      const details = {};
      main.querySelectorAll('.sacrament-detail').forEach(el => {
        details[el.dataset.label] = el.value.trim();
      });

      const patientName =
        details['Patient / Sick Person Name'] || '';
      const patientMobile = details['Contact Number'] || '';

      const fullName = name || patientName;
      const contact = mobile || patientMobile;

      if (!service || !fullName || !contact) {
        throw new Error('Please provide the required name and contact number.');
      }

      if (!isAnointing &&
          (!paymentMethod || !amount || !transactionReference || !notes)) {
        throw new Error('Please complete all required request and payment fields.');
      }

      const reference =
        'SA-' + Date.now().toString().slice(-8);

      const { error: saveError } = await sb
        .from('service_requests')
        .insert({
          owner_id: user.id,
          reference,
          service,
          full_name: fullName,
          mobile: contact,
          notes,
          payment_method: paymentMethod || null,
          amount: amount ? Number(amount) : 0,
          transaction_reference: transactionReference || null,
          sacrament_details: details,
          status: 'PENDING'
        });

      if (saveError) throw saveError;

      main.querySelectorAll('input, select, textarea').forEach(el => {
        if (el.type !== 'file') el.disabled = true;
      });

      btn.textContent = 'Submitted';
      if (typeof window.toast === 'function') {
        window.toast('Request submitted successfully.');
      } else {
        alert('Request submitted successfully. Reference: ' + reference);
      }

    } catch (error) {
      alert('Request not submitted: ' + (error.message || 'Please try again.'));
      btn.disabled = false;
      btn.textContent = originalText;
    }
  };

  // ADMIN: Load and display all service requests
  let requestRows = [];

  window.render = async function () {
    const body = document.getElementById('dataBody');
    if (!body) return;

    body.innerHTML =
      '<tr><td colspan="8">Loading requests from Supabase...</td></tr>';

    try {
      const { sb } = await getAdmin();

      const { data, error } = await sb
        .from('service_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      requestRows = data || [];

      const search =
        document.getElementById('search')?.value.toLowerCase() || '';

      const rows = requestRows.filter(r =>
        [
          r.reference, r.full_name, r.mobile,
          r.service, r.status, r.transaction_reference
        ].join(' ').toLowerCase().includes(search)
      );

      body.innerHTML = rows.length
        ? rows.map(r => `
          <tr>
            <td><b>${esc(r.reference)}</b>
              <div class="muted">${esc(r.full_name)}</div>
            </td>
            <td>
              <select data-status="${esc(r.id)}">
                ${['PENDING','PROCESSING','APPROVED','COMPLETED','REJECTED']
                  .map(s => `<option ${r.status === s ? 'selected' : ''}>${s}</option>`)
                  .join('')}
              </select>
            </td>
            <td>${esc(r.service)}</td>
            <td>${esc(r.payment_method || '—')}</td>
            <td>₱ ${esc(r.amount)}</td>
            <td>${esc(r.transaction_reference || '—')}</td>
            <td>${r.proof_path ? 'Uploaded' : '—'}</td>
            <td>${esc(new Date(r.created_at).toLocaleString())}</td>
            <td>
              <button type="button" data-save="${esc(r.id)}">Save Status</button>
              <button type="button" data-delete="${esc(r.id)}">Delete</button>
            </td>
          </tr>
        `).join('')
        : '<tr><td colspan="9" style="text-align:center;padding:25px">No service requests yet.</td></tr>';

    } catch (error) {
      body.innerHTML =
        `<tr><td colspan="9">${esc(error.message)}</td></tr>`;
    }
  };

  async function updateStatus(id) {
    try {
      const { sb } = await getAdmin();
      const select = document.querySelector(`[data-status="${id}"]`);
      if (!select) return;

      const { error } = await sb
        .from('service_requests')
        .update({ status: select.value })
        .eq('id', id);

      if (error) throw error;

      alert('Request status updated.');
      await window.render();

    } catch (error) {
      alert('Update failed: ' + error.message);
    }
  }

  async function deleteRequest(id) {
    if (!confirm('Permanently delete this service request?')) return;

    try {
      const { sb } = await getAdmin();

      const { error } = await sb
        .from('service_requests')
        .delete()
        .eq('id', id);

      if (error) throw error;

      alert('Request deleted.');
      await window.render();

    } catch (error) {
      alert('Delete failed: ' + error.message);
    }
  }

  document.addEventListener('click', event => {
    const saveButton = event.target.closest('[data-save]');
    const deleteButton = event.target.closest('[data-delete]');

    if (saveButton) updateStatus(saveButton.dataset.save);
    if (deleteButton) deleteRequest(deleteButton.dataset.delete);
  });

  document.addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('dataBody')) return;

    // Generic local-only Add Record is not used for parishioner requests.
    const addButton = document.querySelector('[onclick="openModal()"]');
    if (addButton) addButton.hidden = true;

    document.getElementById('search')?.addEventListener('input', () => {
      window.render();
    });

    window.render();
  });

})();
        
