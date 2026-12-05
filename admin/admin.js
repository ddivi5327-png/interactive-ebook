
// const $ = id => document.getElementById(id);

// let rows = [];
// let currentView = 'paid';
// let deleteTarget = null;

// const call = async (url, body) => {
//   const response = await fetch(url, {
//     method: body ? 'POST' : 'GET',

//     headers: {
//       'x-admin-key': $('key').value,
//       'Content-Type': 'application/json'
//     },

//     body: body ? JSON.stringify(body) : undefined
//   });

//   const result = await response.json();

//   if (!response.ok) {
//     throw new Error(result.error || 'Something went wrong.');
//   }

//   return result;
// };

// function show(message) {
//   $('out').textContent = message;
// }

// // =================================
// // LOAD ACCOUNTS
// // =================================

// async function load() {
//   try {
//     rows = await call('/api/admin/users');

//     render();

//     show('Loaded ' + rows.length + ' accounts.');

//   } catch (error) {
//     show(error.message);
//   }
// }

// // =================================
// // RENDER SAME TABLE
// // =================================

// function render() {

//   const query = $('q').value.trim().toLowerCase();

//   const paidRows = rows.filter(user => user.paid);

//   const unpaidRows = rows.filter(user => !user.paid);

//   // Always update both counts.

//   $('paidCount').textContent = paidRows.length;
//   $('unpaidCount').textContent = unpaidRows.length;

//   // Choose current table content.

//   const visibleRows = (
//     currentView === 'paid'
//       ? paidRows
//       : unpaidRows
//   ).filter(user =>
//     user.email.toLowerCase().includes(query)
//   );

//   const tbody = $('accountRows');

//   tbody.textContent = '';

//   // Update selected button appearance.

//   $('showPaid').classList.toggle(
//     'active',
//     currentView === 'paid'
//   );

//   $('showUnpaid').classList.toggle(
//     'active',
//     currentView === 'unpaid'
//   );

//   // Display accounts in the SAME table.

//   visibleRows.forEach(user => {

//     const tr = tbody.insertRow();

//     addCell(tr, user.email);

//     addCell(tr, user.joined || '-');

//     addCell(
//       tr,
//       user.paid_on || '-'
//     );

//     addCell(
//       tr,
//       (user.done || 0) + '/26'
//     );

//     const actionCell = tr.insertCell();

//     // Only two account status actions.

//     const statusButton = document.createElement('button');

//     if (currentView === 'paid') {

//       statusButton.textContent = 'Mark NOT PAID';
//       statusButton.className = 'unpaid-btn';

//       statusButton.onclick = () => {
//         setPaid(user.email, false);
//       };

//     } else {

//       statusButton.textContent = 'Mark PAID';
//       statusButton.className = 'paid-btn';

//       statusButton.onclick = () => {
//         setPaid(user.email, true);
//       };

//     }

//     actionCell.appendChild(statusButton);

//     // Delete button.

//     const deleteButton = document.createElement('button');

//     deleteButton.textContent = 'Delete';
//     deleteButton.className = 'delete-btn';

//     deleteButton.onclick = () => {
//       openDeletePopup(user.email);
//     };

//     actionCell.appendChild(deleteButton);

//   });

//   if (visibleRows.length === 0) {

//     const tr = tbody.insertRow();
//     const td = tr.insertCell();

//     td.colSpan = 5;
//     td.textContent = 'No accounts found.';
//     td.style.textAlign = 'center';
//     td.style.padding = '20px';

//   }
// }

// // =================================
// // ADD TABLE CELL
// // =================================

// function addCell(row, value) {
//   const cell = row.insertCell();
//   cell.textContent = value;
//   return cell;
// }

// // =================================
// // SWITCH PAID ACCOUNTS
// // =================================

// $('showPaid').onclick = () => {

//   currentView = 'paid';

//   render();

// };

// // =================================
// // SWITCH NOT PAID ACCOUNTS
// // =================================

// $('showUnpaid').onclick = () => {

//   currentView = 'unpaid';

//   render();

// };

// // =================================
// // MARK PAID / NOT PAID
// // =================================

// async function setPaid(email, paid) {

//   try {

//     const result = await call('/api/admin/paid', {
//       email,
//       paid
//     });

//     show(
//       email + ' is now ' +
//       (result.paid ? 'PAID' : 'NOT PAID')
//     );

//     await load();

//   } catch (error) {

//     show(error.message);

//   }

// }

// // =================================
// // MANUAL EMAIL ACTIONS
// // =================================

// $('mp').onclick = () => {

//   const email = $('em').value.trim();

//   if (!email) {
//     show('Enter parent email first.');
//     return;
//   }

//   setPaid(email, true);

// };

// $('mu').onclick = () => {

//   const email = $('em').value.trim();

//   if (!email) {
//     show('Enter parent email first.');
//     return;
//   }

//   setPaid(email, false);

// };

// // =================================
// // SEARCH
// // =================================

// $('q').oninput = render;

// // =================================
// // OPEN DELETE POPUP
// // =================================

// function openDeletePopup(email) {

//   deleteTarget = email;

//   $('deleteEmail').textContent = email;

//   $('deletePopup').style.display = 'flex';

// }

// // =================================
// // CLOSE DELETE POPUP
// // =================================

// function closeDeletePopup() {

//   $('deletePopup').style.display = 'none';

//   deleteTarget = null;

//   $('confirmDelete').disabled = false;

//   $('confirmDelete').textContent = 'Yes, Delete';

// }

// $('cancelDelete').onclick = closeDeletePopup;

// // =================================
// // CONFIRM DELETE
// // =================================

// $('confirmDelete').onclick = async () => {

//   if (!deleteTarget) return;

//   const email = deleteTarget;

//   const button = $('confirmDelete');

//   button.disabled = true;

//   button.textContent = 'Deleting...';

//   try {

//     const result = await call('/api/admin/delete', {
//       email
//     });

//     closeDeletePopup();

//     show(result.message || 'Account deleted successfully.');

//     await load();

//   } catch (error) {

//     button.disabled = false;

//     button.textContent = 'Yes, Delete';

//     show(error.message);

//   }

// };

// // Close when clicking outside popup.

// $('deletePopup').onclick = event => {

//   if (event.target === $('deletePopup')) {
//     closeDeletePopup();
//   }

// };

// // Escape key closes popup.

// document.addEventListener('keydown', event => {

//   if (event.key === 'Escape') {
//     closeDeletePopup();
//   }

// });

// // =================================
// // INITIAL LOAD
// // =================================

// // Default view is PAID accounts.

// currentView = 'paid';

// $('load').onclick = load;









const $ = id => document.getElementById(id);

let rows = [];
let currentView = 'paid';
let deleteTarget = null;

// Render backend URL from config.js
const API = (window.CFG?.API || '').replace(/\/$/, '');

const call = async (url, body) => {
  if (!API) {
    throw new Error('Backend API URL is missing in config.js.');
  }

  const response = await fetch(`${API}${url}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      'x-admin-key': $('key').value,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || 'Something went wrong.');
  }

  return result;
};

function show(message) {
  $('out').textContent = message;
}

// =================================
// LOAD ACCOUNTS
// =================================

async function load() {
  try {
    rows = await call('/api/admin/users');
    render();
    show('Loaded ' + rows.length + ' accounts.');
  } catch (error) {
    show(error.message);
  }
}

// =================================
// RENDER SAME TABLE
// =================================

function render() {
  const query = $('q').value.trim().toLowerCase();

  const paidRows = rows.filter(user => user.paid);
  const unpaidRows = rows.filter(user => !user.paid);

  $('paidCount').textContent = paidRows.length;
  $('unpaidCount').textContent = unpaidRows.length;

  const visibleRows = (
    currentView === 'paid' ? paidRows : unpaidRows
  ).filter(user =>
    user.email.toLowerCase().includes(query)
  );

  const tbody = $('accountRows');
  tbody.textContent = '';

  $('showPaid').classList.toggle('active', currentView === 'paid');
  $('showUnpaid').classList.toggle('active', currentView === 'unpaid');

  visibleRows.forEach(user => {
    const tr = tbody.insertRow();

    addCell(tr, user.email);
    addCell(tr, user.joined || '-');
    addCell(tr, user.paid_on || '-');
    addCell(tr, (user.done || 0) + '/26');

    const actionCell = tr.insertCell();

    const statusButton = document.createElement('button');

    if (currentView === 'paid') {
      statusButton.textContent = 'Mark NOT PAID';
      statusButton.className = 'unpaid-btn';
      statusButton.onclick = () => setPaid(user.email, false);
    } else {
      statusButton.textContent = 'Mark PAID';
      statusButton.className = 'paid-btn';
      statusButton.onclick = () => setPaid(user.email, true);
    }

    actionCell.appendChild(statusButton);

    const deleteButton = document.createElement('button');
    deleteButton.textContent = 'Delete';
    deleteButton.className = 'delete-btn';
    deleteButton.onclick = () => openDeletePopup(user.email);

    actionCell.appendChild(deleteButton);
  });

  if (visibleRows.length === 0) {
    const tr = tbody.insertRow();
    const td = tr.insertCell();

    td.colSpan = 5;
    td.textContent = 'No accounts found.';
    td.style.textAlign = 'center';
    td.style.padding = '20px';
  }
}

// =================================
// ADD TABLE CELL
// =================================

function addCell(row, value) {
  const cell = row.insertCell();
  cell.textContent = value;
  return cell;
}

// =================================
// SWITCH PAID ACCOUNTS
// =================================

$('showPaid').onclick = () => {
  currentView = 'paid';
  render();
};

// =================================
// SWITCH NOT PAID ACCOUNTS
// =================================

$('showUnpaid').onclick = () => {
  currentView = 'unpaid';
  render();
};

// =================================
// MARK PAID / NOT PAID
// =================================

async function setPaid(email, paid) {
  try {
    const result = await call('/api/admin/paid', {
      email,
      paid
    });

    show(
      email + ' is now ' +
      (result.paid ? 'PAID' : 'NOT PAID')
    );

    await load();
  } catch (error) {
    show(error.message);
  }
}

// =================================
// MANUAL EMAIL ACTIONS
// =================================

$('mp').onclick = () => {
  const email = $('em').value.trim();

  if (!email) {
    show('Enter parent email first.');
    return;
  }

  setPaid(email, true);
};

$('mu').onclick = () => {
  const email = $('em').value.trim();

  if (!email) {
    show('Enter parent email first.');
    return;
  }

  setPaid(email, false);
};

// =================================
// SEARCH
// =================================

$('q').oninput = render;

// =================================
// OPEN DELETE POPUP
// =================================

function openDeletePopup(email) {
  deleteTarget = email;
  $('deleteEmail').textContent = email;
  $('deletePopup').style.display = 'flex';
}

// =================================
// CLOSE DELETE POPUP
// =================================

function closeDeletePopup() {
  $('deletePopup').style.display = 'none';
  deleteTarget = null;
  $('confirmDelete').disabled = false;
  $('confirmDelete').textContent = 'Yes, Delete';
}

$('cancelDelete').onclick = closeDeletePopup;

// =================================
// CONFIRM DELETE
// =================================

$('confirmDelete').onclick = async () => {
  if (!deleteTarget) return;

  const email = deleteTarget;
  const button = $('confirmDelete');

  button.disabled = true;
  button.textContent = 'Deleting...';

  try {
    const result = await call('/api/admin/delete', {
      email
    });

    closeDeletePopup();
    show(result.message || 'Account deleted successfully.');

    await load();
  } catch (error) {
    button.disabled = false;
    button.textContent = 'Yes, Delete';
    show(error.message);
  }
};

// Close when clicking outside popup.

$('deletePopup').onclick = event => {
  if (event.target === $('deletePopup')) {
    closeDeletePopup();
  }
};

// Escape key closes popup.

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeDeletePopup();
  }
});

// =================================
// INITIAL LOAD
// =================================

currentView = 'paid';

$('load').onclick = load;

