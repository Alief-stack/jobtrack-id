// Kunci Database Lokal
const DB_KEY = 'jobtrack_id_applications_v1';
const PROFILE_KEY = 'jobtrack_id_profile_v1';

// State Aplikasi
let applications = JSON.parse(localStorage.getItem(DB_KEY)) || [];
let currentFilter = 'ALL';

// Inisialisasi Tanggal Hari Ini
document.getElementById('applyDate').valueAsDate = new Date();

// Muat Nama Pelamar Tersimpan
const savedProfile = JSON.parse(localStorage.getItem(PROFILE_KEY)) || {};
if (savedProfile.name) document.getElementById('applicantName').value = savedProfile.name;
if (savedProfile.status) document.getElementById('applicantStatus').value = savedProfile.status;

// --- 1. SISTEM DATABASE (CRUD & PERSISTENCE) ---
function saveToDB() {
  localStorage.setItem(DB_KEY, JSON.stringify(applications));
  renderAll();
}

function saveProfile() {
  const profile = {
    name: document.getElementById('applicantName').value.trim(),
    status: document.getElementById('applicantStatus').value
  };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

function addApplication(appData) {
  applications.unshift({
    id: 'APP-' + Date.now(),
    ...appData,
    createdAt: new Date().toISOString()
  });
  saveProfile();
  saveToDB();
  showToast('Lamaran berhasil disimpan ke database!');
}

function updateApplicationStatus(id, newStatus) {
  const idx = applications.findIndex(item => item.id === id);
  if (idx !== -1) {
    applications[idx].status = newStatus;
    saveToDB();
    showToast(`Status diubah menjadi ${newStatus}`);
  }
}

function deleteApplication(id) {
  if (confirm('Hapus data lamaran ini dari database?')) {
    applications = applications.filter(item => item.id !== id);
    saveToDB();
    showToast('Data lamaran dihapus');
  }
}

// --- 2. GENERATOR EMAIL HR OTOMATIS ---
function generateEmailDraft() {
  const name = document.getElementById('applicantName').value.trim() || '[Nama Lengkap Anda]';
  const status = document.getElementById('applicantStatus').value;
  const company = document.getElementById('companyName').value.trim() || '[Nama Perusahaan]';
  const position = document.getElementById('jobPosition').value.trim() || '[Posisi yang Dilamar]';
  const hrEmail = document.getElementById('hrEmail').value.trim();

  let statusSentence = '';
  if (status === 'mahasiswa_akhir') {
    statusSentence = 'Saat ini saya merupakan mahasiswa tingkat akhir yang telah menyelesaikan perkuliahan teori, memiliki izin resmi dari kampus untuk melamar kerja, serta siap mengikuti proses seleksi dan penempatan penuh waktu.';
  } else if (status === 'fresh_graduate') {
    statusSentence = 'Saya merupakan lulusan baru yang memiliki semangat kerja tinggi, disiplin, dan siap berkontribusi langsung dalam operasional tim.';
  } else {
    statusSentence = 'Saya memiliki pengalaman kerja yang relevan dan siap memberikan kontribusi maksimal bagi perusahaan.';
  }

  // Ambil daftar berkas yang dicentang
  const checkedDocs = Array.from(document.querySelectorAll('.doc-check:checked'))
    .filter(cb => cb.value !== 'Ukuran < 2MB')
    .map(cb => `- ${cb.value}`)
    .join('\n');

  const subject = `Lamaran Kerja - ${position} - ${name}`;
  const body = `Yth. Bapak/Ibu HRD ${company},

Dengan hormat,
Melalui email ini, saya bermaksud mengajukan lamaran pekerjaan untuk posisi ${position} di ${company}.

${statusSentence} Sebagai bahan pertimbangan, bersama email ini saya lampirkan dokumen pendukung dalam format PDF:
${checkedDocs || '- Curriculum Vitae (CV)'}

Besar harapan saya untuk dapat diberikan kesempatan mengikuti tahap seleksi dan wawancara. Atas perhatian dan waktu Bapak/Ibu, saya ucapkan terima kasih.

Hormat saya,
${name}`;

  document.getElementById('previewSubject').textContent = `Subjek: ${subject}`;
  document.getElementById('previewBody').textContent = body;

  // Update tautan mailto
  const mailtoUrl = `mailto:${encodeURIComponent(hrEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  document.getElementById('btnOpenMail').href = mailtoUrl;
}

// Event Listener Real-time Form
['applicantName', 'applicantStatus', 'companyName', 'jobPosition', 'hrEmail'].forEach(id => {
  document.getElementById(id).addEventListener('input', generateEmailDraft);
});
document.querySelectorAll('.doc-check').forEach(cb => {
  cb.addEventListener('change', generateEmailDraft);
});

// Tombol Salin Email
document.getElementById('btnCopyEmail').addEventListener('click', () => {
  const subject = document.getElementById('previewSubject').textContent.replace('Subjek: ', '');
  const body = document.getElementById('previewBody').textContent;
  navigator.clipboard.writeText(`${subject}\n\n${body}`);
  showToast('Subjek & isi email disalin!');
});

// Tombol Simpan Lamaran
document.getElementById('btnSaveApp').addEventListener('click', () => {
  const company = document.getElementById('companyName').value.trim();
  const position = document.getElementById('jobPosition').value.trim();

  if (!company || !position) {
    alert('Nama Perusahaan dan Posisi wajib diisi!');
    return;
  }

  addApplication({
    company,
    position,
    hrEmail: document.getElementById('hrEmail').value.trim(),
    applyDate: document.getElementById('applyDate').value,
    status: 'Terkirim'
  });

  // Reset form target
  document.getElementById('companyName').value = '';
  document.getElementById('jobPosition').value = '';
  document.getElementById('hrEmail').value = '';
  generateEmailDraft();
  switchTab('tab-dashboard');
});

// --- 3. PERHITUNGAN HARI & RENDER UI ---
function getDaysElapsed(dateString) {
  const applyDate = new Date(dateString);
  const today = new Date();
  const diffTime = today - applyDate;
  return Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));
}

function renderAll() {
  let followUpCount = 0;
  let interviewCount = 0;

  const followUpContainer = document.getElementById('followup-list');
  const recentContainer = document.getElementById('recent-list');
  const trackerContainer = document.getElementById('tracker-list');

  followUpContainer.innerHTML = '';
  recentContainer.innerHTML = '';
  trackerContainer.innerHTML = '';

  applications.forEach(app => {
    const days = getDaysElapsed(app.applyDate);
    const needsFollowUp = app.status === 'Terkirim' && days >= 14;

    if (needsFollowUp || app.status === 'Follow-Up') followUpCount++;
    if (app.status === 'Interview') interviewCount++;

    // Render Radar Follow-Up
    if (needsFollowUp) {
      followUpContainer.innerHTML += `
        <div class="app-card alert-border">
          <div class="card-top">
            <span class="company-title">${app.company}</span>
            <span class="badge badge-Follow-Up">${days} hari lalu</span>
          </div>
          <div class="position-sub">${app.position}</div>
          <button class="btn-outline-sm" onclick="copyFollowUp('${app.company}', '${app.position}', '${app.id}')">
            📋 Salin Email Follow-Up HR
          </button>
        </div>
      `;
    }

    // Render Tracker (dengan Filter)
    if (currentFilter === 'ALL' || app.status === currentFilter) {
      trackerContainer.innerHTML += createCardHTML(app, days);
    }
  });

  // Render 3 Aktivitas Terbaru
  applications.slice(0, 3).forEach(app => {
    const days = getDaysElapsed(app.applyDate);
    recentContainer.innerHTML += createCardHTML(app, days);
  });

  // Empty States
  if (!followUpContainer.innerHTML) {
    followUpContainer.innerHTML = `<div class="empty-state">Belum ada lamaran yang melewati batas 14 hari.</div>`;
  }
  if (!recentContainer.innerHTML) {
    recentContainer.innerHTML = `<div class="empty-state">Belum ada data lamaran. Tekan "+ Buat Lamaran" untuk mulai.</div>`;
  }
  if (!trackerContainer.innerHTML) {
    trackerContainer.innerHTML = `<div class="empty-state">Tidak ada lamaran pada kategori ini.</div>`;
  }

  // Update Statistik
  document.getElementById('stat-total').textContent = applications.length;
  document.getElementById('stat-followup').textContent = followUpCount;
  document.getElementById('stat-interview').textContent = interviewCount;
}

function createCardHTML(app, days) {
  return `
    <div class="app-card">
      <div class="card-top">
        <span class="company-title">${app.company}</span>
        <span class="badge badge-${app.status}">${app.status}</span>
      </div>
      <div class="position-sub">${app.position}</div>
      <div class="meta-info">Dikirim: ${app.applyDate} (${days} hari lalu)</div>
      <div class="card-actions">
        <select onchange="updateApplicationStatus('${app.id}', this.value)">
          <option value="Terkirim" ${app.status === 'Terkirim' ? 'selected' : ''}>Terkirim</option>
          <option value="Follow-Up" ${app.status === 'Follow-Up' ? 'selected' : ''}>Follow-Up</option>
          <option value="Interview" ${app.status === 'Interview' ? 'selected' : ''}>Interview</option>
          <option value="Ditolak" ${app.status === 'Ditolak' ? 'selected' : ''}>Arsip / Ditolak</option>
        </select>
        <button class="btn-del" onclick="deleteApplication('${app.id}')">Hapus</button>
      </div>
    </div>
  `;
}

// Generator Cepat Email Follow-Up
window.copyFollowUp = function(company, position, id) {
  const name = document.getElementById('applicantName').value.trim() || '[Nama Anda]';
  const text = `Subjek: Follow-Up Lamaran Kerja - ${position} - ${name}\n\nYth. Bapak/Ibu HRD ${company},\n\nDengan hormat,\nMelalui email ini saya bermaksud menanyakan perkembangan proses seleksi untuk posisi ${position} yang telah saya kirimkan dua minggu lalu. Saya tetap sangat antusias untuk dapat berkontribusi di ${company}.\n\nTerima kasih atas waktu dan perhatian Bapak/Ibu.\n\nHormat saya,\n${name}`;
  navigator.clipboard.writeText(text);
  updateApplicationStatus(id, 'Follow-Up');
  showToast('Template Follow-Up disalin & status diperbarui!');
};

// --- 4. NAVIGASI & BACKUP DATABASE JSON ---
function switchTab(targetId) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.target === targetId);
  });
  document.getElementById(targetId).classList.add('active');
}

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.target));
});

document.querySelectorAll('.filter-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    currentFilter = chip.dataset.filter;
    renderAll();
  });
});

// Modal Backup & Restore
const modal = document.getElementById('backupModal');
document.getElementById('btnBackupModal').addEventListener('click', () => modal.classList.remove('hidden'));
document.getElementById('btnCloseModal').addEventListener('click', () => modal.classList.add('hidden'));

document.getElementById('btnExportJSON').addEventListener('click', () => {
  const dataStr = JSON.stringify({ profile: savedProfile, applications }, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `JobTrackID_Backup_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  showToast('File backup database diunduh!');
});

document.getElementById('inputImportJSON').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const imported = JSON.parse(event.target.result);
      if (Array.isArray(imported.applications)) {
        applications = imported.applications;
        saveToDB();
        modal.classList.add('hidden');
        showToast('Database berhasil dipulihkan!');
      } else {
        alert('Format file JSON tidak valid.');
      }
    } catch {
      alert('Gagal membaca file backup.');
    }
  };
  reader.readAsText(file);
});

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2500);
}

// --- 5. REGISTRASI SERVICE WORKER (PWA OFFLINE) ---
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => console.log('Service Worker aktif:', reg.scope))
      .catch((err) => console.error('Service Worker gagal:', err));
  });
}

// Jalankan Saat Pertama Kali Dibuka
generateEmailDraft();
renderAll();