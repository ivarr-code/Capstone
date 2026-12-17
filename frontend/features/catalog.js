/**
 * Catalog Feature Module
 * Capstone Smart Warehouse Dashboard
 * Handles inventory item grid rendering, live search, pagination,
 * SOH > 0 visibility rule, Rack Ending (05-09) filter, Bidang filter, and urgent take modal trigger
 */

window.catalogCurrentPage = 1;
const CATALOG_ITEMS_PER_PAGE = 9;

/**
 * Helper to resolve numeric SOH from any item record format (JSON / Excel upload)
 */
window.getItemSohNumeric = function(item) {
  if (!item) return 0;
  const raw = item.soh !== undefined && item.soh !== null && item.soh !== ''
    ? item.soh
    : (item['Stok SOH'] !== undefined && item['Stok SOH'] !== null && item['Stok SOH'] !== ''
      ? item['Stok SOH']
      : (item.SOH !== undefined ? item.SOH : 0));
  const num = Number(raw);
  return Number.isFinite(num) ? num : 0;
};

/**
 * Helper to extract last 2 digits from binloc string (e.g., "020307" -> "07", "PCB 080305" -> "05")
 */
window.extractBinlocRackEnding = function(binloc) {
  const s = String(binloc || '').trim();
  if (!s || s === '-') return null;
  const digitGroups = s.match(/\d+/g);
  if (!digitGroups || digitGroups.length === 0) return null;
  const lastGroup = digitGroups[digitGroups.length - 1];
  if (lastGroup.length >= 2) {
    return lastGroup.slice(-2);
  }
  return lastGroup.padStart(2, '0');
};

window.changeCatalogPage = function(delta) {
  window.catalogCurrentPage += delta;
  window.renderCatalog();
  const targetEl = document.getElementById('view-catalog') || document.getElementById('catalogGridContainer');
  if (targetEl) {
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

window.populateBidangFilterOptions = function(dataset) {
  const bidangFilter = document.getElementById('catalogBidangFilter');
  if (!bidangFilter || !Array.isArray(dataset)) return;

  const currentVal = bidangFilter.value;
  const bidangSet = new Set();

  dataset.forEach(item => {
    if (!item) return;
    if (window.getItemSohNumeric(item) <= 0) return;
    const b = item.bidang || item['Bidang'] || item.category;
    if (b && String(b).trim() !== '') {
      bidangSet.add(String(b).trim());
    }
  });

  // Sort: official divisions first, then Umum / others
  const sortedBidangs = Array.from(bidangSet).sort((a, b) => {
    const aIsUmum = a.startsWith('Umum') || a.startsWith('Bahan');
    const bIsUmum = b.startsWith('Umum') || b.startsWith('Bahan');
    if (aIsUmum && !bIsUmum) return 1;
    if (!aIsUmum && bIsUmum) return -1;
    return a.localeCompare(b);
  });

  // Preserve 'ALL' option
  bidangFilter.innerHTML = '<option value="ALL">Semua Bidang</option>';
  sortedBidangs.forEach(b => {
    const opt = document.createElement('option');
    opt.value = b;
    opt.textContent = b;
    if (b === currentVal) opt.selected = true;
    bidangFilter.appendChild(opt);
  });
};

window.matchesFormulirBidang = function(itemBidang, selectedBidang) {
  const sb = String(selectedBidang || '').trim().toLowerCase();
  if (!sb || sb === 'all') return true;
  const ib = String(itemBidang || '').trim().toLowerCase();
  if (!ib) return false;
  if (ib === sb || ib.includes(sb) || sb.includes(ib)) return true;
  if (sb.includes('kontrol') || sb.includes('instrumen') || sb.includes('konin')) {
    return ib.includes('konin') || ib.includes('kontrol') || ib.includes('instrumen');
  }
  if (sb.includes('mekanik')) {
    return ib.includes('mesin') || ib.includes('mekanik');
  }
  if (sb.includes('operasi') || sb.includes('produksi')) {
    return ib.includes('operasi') || ib.includes('kimia') || ib.includes('produksi') || ib.includes('bahan bakar');
  }
  return false;
};

window.renderCatalog = function() {
  const container = document.getElementById('catalogGridContainer');
  const paginationBar = document.getElementById('catalogPaginationBar');
  const btnPrev = document.getElementById('btnCatalogPrev');
  const btnNext = document.getElementById('btnCatalogNext');
  const pageIndicator = document.getElementById('catalogPageIndicator');

  if (!container) return;

  const searchInput = document.getElementById('catalogSearchInput');
  const rawSearch = (typeof window.fpCatalogSearchTerm === 'string' && window.fpCatalogSearchTerm !== '')
    ? window.fpCatalogSearchTerm
    : (searchInput ? searchInput.value : '');
  const searchTerm = String(rawSearch || '').toLowerCase().trim();

  const rackEndingFilter = document.getElementById('rack-ending-filter');
  const selectedRackEnding = rackEndingFilter ? rackEndingFilter.value : 'ALL';

  const unitFilter = document.getElementById('catalogUnitFilter');
  const selectedUnit = unitFilter ? unitFilter.value : 'ALL';

  const fpBidangSelect = document.getElementById('fp-bidang');
  const bidangFilter = document.getElementById('catalogBidangFilter');
  const selectedBidang = (fpBidangSelect && fpBidangSelect.value)
    ? fpBidangSelect.value
    : (bidangFilter ? bidangFilter.value : 'ALL');

  const dataset = (typeof window.getActiveDataset === 'function' ? window.getActiveDataset() : null) || window.warehouseData || [];

  // Populate bidang options once if needed
  if (bidangFilter && bidangFilter.options.length <= 1 && dataset.length > 0) {
    window.populateBidangFilterOptions(dataset);
  }

  // Filter items:
  // 0. WAJIB SOH > 0 (Sembunyikan semua material dengan SOH = 0 atau kosong)
  // 1. Search text match (Stock Code, Nama, Merk, Bidang, Binloc) dari input Rincian Material
  // 2. Rack Ending filter match (jika ada)
  // 3. Bidang filter match (tersinkronisasi dengan dropdown Bidang di header Formulir Pengambilan)
  // 4. Unit filter match (jika ada)
  const filteredItems = dataset.filter(item => {
    if (!item) return false;

    // 0. Mandatory SOH > 0 check
    const sohNum = window.getItemSohNumeric(item);
    if (sohNum <= 0) return false;

    const resolvedName = (typeof window.resolveCardItemName === 'function') ? window.resolveCardItemName(item) : (item.name || '');
    const name = String(resolvedName).toLowerCase();
    const stockCode = String(item.stock_code || item.code || '').toLowerCase();
    const brand = String(item.brand || item.mnemonic || '').toLowerCase();
    const bidang = String(item.bidang || item['Bidang'] || item.category || '').toLowerCase();
    const rawBinloc = String(item.binloc || item.bin_loc || item['Lokasi Rak'] || item.lokasi_rak || '');
    const binlocLower = rawBinloc.toLowerCase();

    // 1. Search text match
    const matchesSearch = !searchTerm ||
      stockCode.includes(searchTerm) ||
      name.includes(searchTerm) ||
      brand.includes(searchTerm) ||
      bidang.includes(searchTerm) ||
      binlocLower.includes(searchTerm);

    if (!matchesSearch) return false;

    // 2. Rack Ending filter match (Binloc 2 digit terakhir)
    if (selectedRackEnding !== 'ALL') {
      const ending = window.extractBinlocRackEnding(rawBinloc);
      if (selectedRackEnding === 'MAKET_5_9') {
        if (!['05', '06', '07', '08', '09'].includes(ending)) return false;
      } else {
        if (ending !== selectedRackEnding) return false;
      }
    }

    // 3. Bidang filter match (tersinkronisasi dari #fp-bidang)
    if (selectedBidang && selectedBidang !== 'ALL') {
      const itemBidang = String(item.bidang || item['Bidang'] || item.category || '');
      if (!window.matchesFormulirBidang(itemBidang, selectedBidang)) return false;
    }

    // 4. Unit filter match
    if (selectedUnit !== 'ALL') {
      const itemUnit = String(item.unit_kerja || item.warehouse_unit || '').toUpperCase();
      if (selectedUnit === 'GP') {
        if (!(itemUnit.includes('1') || itemUnit.includes('2') || itemUnit.includes('GP'))) return false;
      } else if (selectedUnit === 'PT') {
        if (!(itemUnit.includes('9') || itemUnit.includes('PT'))) return false;
      }
    }

    return true;
  });

  const availBadge = document.getElementById('catalog-available-badge');
  if (availBadge) {
    availBadge.textContent = filteredItems.length.toLocaleString('id-ID');
  }

  if (filteredItems.length === 0) {
    if (paginationBar) paginationBar.style.display = 'none';
    const filterDescParts = [];
    if (searchTerm) filterDescParts.push(`pencarian "${searchTerm}"`);
    if (selectedRackEnding === 'MAKET_5_9') filterDescParts.push('Rak Maket (05-09)');
    else if (selectedRackEnding !== 'ALL') filterDescParts.push(`Rak Akhiran ${selectedRackEnding}`);
    if (selectedBidang !== 'ALL') filterDescParts.push(`Bidang ${selectedBidang}`);
    if (selectedUnit !== 'ALL') filterDescParts.push(`Unit ${selectedUnit}`);
    const filterSummary = filterDescParts.length > 0 ? filterDescParts.join(' & ') : 'filter saat ini';

    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 3rem; background: var(--pln-white, #fff); border-radius: 8px; border: 1px dashed #cbd5e1; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
        <i class="fa-solid fa-box-open" style="font-size: 3rem; color: #0284c7; margin-bottom: 1rem;"></i>
        <h3 style="color: #112a46; font-weight: 800; font-family: 'Montserrat', sans-serif;">Material Tersedia (SOH &gt; 0) Tidak Ditemukan</h3>
        <p style="color: #64748b; font-size: 0.9rem; margin-top: 0.4rem;">Tidak ada barang dengan stok tersedia yang cocok dengan kriteria ${filterSummary}.</p>
      </div>
    `;
    return;
  }

  // Pagination calculation
  const totalPages = Math.ceil(filteredItems.length / CATALOG_ITEMS_PER_PAGE) || 1;
  if (window.catalogCurrentPage > totalPages) window.catalogCurrentPage = totalPages;
  if (window.catalogCurrentPage < 1) window.catalogCurrentPage = 1;

  const startIndex = (window.catalogCurrentPage - 1) * CATALOG_ITEMS_PER_PAGE;
  const displayItems = filteredItems.slice(startIndex, startIndex + CATALOG_ITEMS_PER_PAGE);

  container.innerHTML = displayItems.map(item => {
    const itemId = item.id || item.stock_code;
    const stockCode = item.stock_code || 'SKU-000';
    const name = window.resolveCardItemName ? window.resolveCardItemName(item) : (item.name || 'Material Item');
    const brand = item.brand || item.mnemonic || '-';
    const desc = item.description || item.desc || '-';
    const unitKerja = item.unit_kerja || item.warehouse_unit || 'Unit 1&2';
    const binloc = item.binloc || item.bin_loc || '-';
    const unit = item.unit || 'PCS';
    const bidang = item.bidang || item['Bidang'] || item.category || 'Umum';
    const kondisi = item.kondisi || 'Baik';
    const soh = window.getItemSohNumeric(item);

    const rakInfo = typeof window.resolveRakMaketForStockCode === 'function'
      ? window.resolveRakMaketForStockCode(stockCode)
      : null;
    const maketBadge = rakInfo && rakInfo.aktif
      ? `<span style="display:inline-flex; align-items:center; gap:3px; background:#eef8fb; color:#0b4f6c; border:1px solid #0088a3; border-radius:4px; padding:1px 6px; font-size:10px; font-weight:700; margin-left:4px;" title="Terpetakan di Rak Maket Aktif"><i class="fa-solid fa-lightbulb" style="color:#f9b800;"></i> ${rakInfo.rak} · T${rakInfo.tingkat}</span>`
      : '';

    let sohColor = '#10b981'; // Green (safe)
    let sohStatusText = 'Stok Aman';
    if (soh <= 5) {
      sohColor = '#f59e0b'; // Amber (low)
      sohStatusText = 'Stok Menipis';
    }

    const rackEnding = window.extractBinlocRackEnding(binloc);
    return `
      <div class="material-card" data-soh="${soh}" data-rack-ending="${rackEnding || ''}">
        <div>
          <div class="card-header-badge">
            <span class="sku-badge"><i class="fa-solid fa-barcode"></i> ${stockCode}</span>
            <span class="unit-badge"><i class="fa-solid fa-warehouse"></i> ${unitKerja}</span>
          </div>

          <h5 style="font-weight: 800; color: #112a46; margin-bottom: 6px; margin-top: 6px; font-size: 16px; line-height: 1.3; text-transform: uppercase;">
            ${name}
          </h5>

          <div style="font-size: 12px; color: #64748b; margin-bottom: 12px; line-height: 1.4;">
            [<b>${brand}</b>] ${desc}
          </div>

          <div class="item-meta-grid">
            <div class="meta-item">
              <label>SOH PADA RAK</label>
              <span class="soh-qty" style="color: ${sohColor} !important;">${soh} ${unit}</span>
              <small style="font-size: 10px; color: ${sohColor}; font-weight: 700;">${sohStatusText}</small>
            </div>
            <div class="meta-item">
              <label>LOKASI BINLOC</label>
              <span style="display:flex; align-items:center; flex-wrap:wrap; gap:2px;">
                <i class="fa-solid fa-location-dot" style="color: #0284c7; font-size: 0.9rem;"></i> ${binloc}${maketBadge}
              </span>
            </div>
          </div>

          <div style="margin-top: 8px; padding: 6px 10px; background-color: #f8fafc; border-left: 3px solid #0284c7; border-radius: 4px; font-size: 11px; color: #334155; display: flex; justify-content: space-between; gap: 8px;">
            <div><strong>Kondisi:</strong> <span style="color: #10b981; font-weight: bold;">${kondisi}</span></div>
            <div style="text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${bidang}">
              <strong>Bidang:</strong> <span style="color: #0284c7; font-weight: bold;">${bidang}</span>
            </div>
          </div>
        </div>

        <div style="width: 100%; margin-top: 12px;">
          <button type="button" class="wb-btn-primary" style="width: 100%; padding: 0.62rem 1rem; font-size: 0.88rem;" onclick="window.selectCatalogItemForFormulir('${itemId}')">
            <i class="fa-solid fa-check-to-slot"></i> Pilih Barang
          </button>
        </div>
      </div>
    `;
  }).join('');

  if (paginationBar) {
    paginationBar.style.display = 'flex';
    if (btnPrev) btnPrev.disabled = (window.catalogCurrentPage <= 1);
    if (btnNext) btnNext.disabled = (window.catalogCurrentPage >= totalPages);
    if (pageIndicator) {
      pageIndicator.innerHTML = `Halaman <b>${window.catalogCurrentPage}</b> dari <b>${totalPages}</b> <span style="font-size: 0.8rem; color: #64748b; font-weight: 500;">(${filteredItems.length} Material Tersedia)</span>`;
    }
  }
};

// Event Listeners for Live Search & Filter
document.addEventListener('DOMContentLoaded', () => {
  const searchInput = document.getElementById('catalogSearchInput');
  const clearBtn = document.getElementById('clearCatalogBtn');
  const rackEndingFilter = document.getElementById('rack-ending-filter');
  const unitFilter = document.getElementById('catalogUnitFilter');
  const bidangFilter = document.getElementById('catalogBidangFilter');

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      window.catalogCurrentPage = 1;
      if (clearBtn) clearBtn.style.display = searchInput.value ? 'inline-block' : 'none';
      window.renderCatalog();
    });
  }

  if (clearBtn && searchInput) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      clearBtn.style.display = 'none';
      window.catalogCurrentPage = 1;
      window.renderCatalog();
    });
  }

  if (rackEndingFilter) {
    rackEndingFilter.addEventListener('change', () => {
      window.catalogCurrentPage = 1;
      window.renderCatalog();
    });
  }

  if (unitFilter) {
    unitFilter.addEventListener('change', () => {
      window.catalogCurrentPage = 1;
      window.renderCatalog();
    });
  }

  if (bidangFilter) {
    bidangFilter.addEventListener('change', () => {
      window.catalogCurrentPage = 1;
      window.renderCatalog();
    });
  }

  // Hubungkan dropdown Bidang di Formulir Pengambilan bagian atas ke Katalog Kartu Stock Code
  const fpBidangSelect = document.getElementById('fp-bidang');
  if (fpBidangSelect) {
    fpBidangSelect.addEventListener('change', () => {
      window.catalogCurrentPage = 1;
      window.renderCatalog();
    });
  }
});
