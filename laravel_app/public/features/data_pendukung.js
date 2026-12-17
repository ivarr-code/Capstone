/**
 * Feature Module: Data Pendukung (Master Data User)
 * Capstone Smart Warehouse Dashboard
 * 100% Standalone Localhost User Management
 */

function escapeUserHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

window.renderTableUser = function() {
  const tbody = document.getElementById('tbodyDataUser');
  if (tbody) {
    tbody.innerHTML = '';

    if (!window.dataUserList || window.dataUserList.length === 0) {
      const emptyTr = document.createElement('tr');
      emptyTr.innerHTML = `
        <td colspan="5" style="text-align: center; color: #94a3b8; padding: 2.5rem; font-style: italic;">
          <i class="fa-solid fa-inbox" style="font-size: 1.5rem; display: block; margin-bottom: 0.5rem; color: #cbd5e1;"></i>
          Belum ada data user. Silakan upload file Excel atau klik tombol <strong>"Tambah Baris Kosong"</strong>.
        </td>
      `;
      tbody.appendChild(emptyTr);
    } else {
      window.dataUserList.forEach((user, index) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td contenteditable="true" onblur="window.updateDataUser(${index}, 'nama', this.innerText)" class="bg-white align-middle user-cell-editable" style="border: 1px solid #dee2e6; padding: 10px 12px; text-align: left; outline: none; cursor: text; font-weight: 600;">${escapeUserHtml(user.nama || '')}</td>
          <td contenteditable="true" onblur="window.updateDataUser(${index}, 'bidang', this.innerText)" class="bg-white align-middle user-cell-editable" style="border: 1px solid #dee2e6; padding: 10px 12px; text-align: left; outline: none; cursor: text;">${escapeUserHtml(user.bidang || '')}</td>
          <td contenteditable="true" onblur="window.updateDataUser(${index}, 'unit', this.innerText)" class="bg-white align-middle text-center user-cell-editable" style="border: 1px solid #dee2e6; padding: 10px 12px; text-align: center; outline: none; cursor: text;">${escapeUserHtml(user.unit || '')}</td>
          <td contenteditable="true" onblur="window.updateDataUser(${index}, 'wa', this.innerText)" class="bg-white align-middle text-center user-cell-editable" style="border: 1px solid #dee2e6; padding: 10px 12px; text-align: center; outline: none; cursor: text;">${escapeUserHtml(user.wa || '')}</td>
          <td class="align-middle text-center" style="border: 1px solid #dee2e6; padding: 10px 12px; text-align: center;">
            <button class="btn btn-sm btn-red" onclick="window.deleteDataUser(${index})" title="Hapus User Ini" style="padding: 5px 10px; border-radius: 4px; font-size: 12px; cursor: pointer;">
              <i class="fa-solid fa-trash"></i>
            </button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    }
  }

  window.renderDatalistUser();
};

window.renderDatalistUser = function() {
  const datalist = document.getElementById('listNamaUser');
  if (!datalist) return;
  datalist.innerHTML = '';

  if (window.dataUserList && Array.isArray(window.dataUserList)) {
    const addedNames = new Set();
    window.dataUserList.forEach(user => {
      const name = (user.nama || '').trim();
      if (name && !addedNames.has(name.toLowerCase())) {
        addedNames.add(name.toLowerCase());
        const option = document.createElement('option');
        option.value = name;
        datalist.appendChild(option);
      }
    });
  }
};

window.updateDataUser = function(index, field, value) {
  if (window.dataUserList && window.dataUserList[index]) {
    window.dataUserList[index][field] = (value || '').trim();
    try {
      localStorage.setItem('capstone_users', JSON.stringify(window.dataUserList));
    } catch (e) {}
  }
};

window.deleteDataUser = function(index) {
  if (!window.dataUserList || index < 0 || index >= window.dataUserList.length) return;

  const user = window.dataUserList[index];
  const name = user ? user.nama : 'User';

  if (!confirm(`Hapus data user "${name}"?`)) return;

  window.dataUserList.splice(index, 1);
  window.renderTableUser();

  try {
    localStorage.setItem('capstone_users', JSON.stringify(window.dataUserList));
  } catch (e) {}

  if (window.API && typeof window.API.saveUsers === 'function') {
    window.API.saveUsers(window.dataUserList).catch(() => {});
  }
};

window.addNewUserRow = function() {
  if (!window.dataUserList) window.dataUserList = [];
  window.dataUserList.push({
    nama: "Nama User Baru",
    bidang: "Pemeliharaan",
    unit: "Unit 1&2",
    wa: "081234567890"
  });
  window.renderTableUser();
};

window.saveUserData = async function() {
  const btnSave = document.getElementById('btnSaveUser');
  if (btnSave) {
    btnSave.disabled = true;
    btnSave.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...';
  }

  try {
    const cleaned = (window.dataUserList || []).filter(u => u && (u.nama || u.bidang));
    window.dataUserList = cleaned;

    localStorage.setItem('capstone_users', JSON.stringify(cleaned));

    if (window.API && typeof window.API.saveUsers === 'function') {
      await window.API.saveUsers(cleaned);
    }

    if (typeof window.addNotification === 'function') {
      window.addNotification(`Data User berhasil disimpan (${cleaned.length} pengguna)`);
    }

    alert(`✅ Data User (${cleaned.length} orang) berhasil disimpan secara permanen di database lokal!`);
  } catch (err) {
    console.error("Save users error:", err);
    alert("Gagal menyimpan data user: " + err.message);
  } finally {
    if (btnSave) {
      btnSave.disabled = false;
      btnSave.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Simpan ke Database';
    }
    window.renderTableUser();
  }
};

window.uploadUserFromExcel = function(e) {
  const fileInput = document.getElementById('fileDataUser');
  if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
    alert("Silakan pilih file Excel terlebih dahulu!");
    return;
  }

  const file = fileInput.files[0];
  const reader = new FileReader();

  reader.onload = function(evt) {
    try {
      const data = new Uint8Array(evt.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json(worksheet);

      if (!rows || rows.length === 0) {
        alert("File Excel kosong atau tidak terbaca!");
        return;
      }

      const importedUsers = rows.map(r => {
        let nama = r['Nama User'] || r['NAMA USER'] || r['Nama'] || r['nama'] || '';
        let bidang = r['Bidang / Bagian'] || r['BIDANG / BAGIAN'] || r['Bidang'] || r['bidang'] || '-';
        let unit = r['Unit'] || r['UNIT'] || 'Unit 1&2';
        let wa = r['Nomor WA'] || r['NOMOR WA'] || r['WA'] || r['wa'] || '-';
        return {
          nama: String(nama).trim(),
          bidang: String(bidang).trim(),
          unit: String(unit).trim(),
          wa: String(wa).trim()
        };
      }).filter(u => u.nama !== '');

      if (importedUsers.length === 0) {
        alert("Tidak ada kolom data user yang cocok pada file Excel!");
        return;
      }

      window.dataUserList = importedUsers;
      window.saveUserData();
      alert(`✅ Berhasil mengimpor ${importedUsers.length} data user dari file Excel!`);
    } catch (err) {
      console.error("Import Excel User error:", err);
      alert("Gagal membaca file Excel: " + err.message);
    }
  };

  reader.readAsArrayBuffer(file);
};

document.addEventListener('DOMContentLoaded', () => {
  const btnAdd = document.getElementById('btnAddRowUser');
  const btnSave = document.getElementById('btnSaveUser');
  const btnUpload = document.getElementById('btnUploadUser');

  if (btnAdd) btnAdd.addEventListener('click', window.addNewUserRow);
  if (btnSave) btnSave.addEventListener('click', window.saveUserData);
  if (btnUpload) btnUpload.addEventListener('click', window.uploadUserFromExcel);
});

