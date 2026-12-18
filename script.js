    const KATA_SANDI_LOGIN = "KapalApi";
    const BATAS_MENIT_TIDAK_AKTIF = 5;

    const BATAS_MS = BATAS_MENIT_TIDAK_AKTIF * 60 * 1000;
    const KEY_LOGIN = "bm_kpdjp_sudah_login";
    const KEY_AKTIVITAS_TERAKHIR = "bm_kpdjp_aktivitas_terakhir";

    /* ===== AKSES LOGIN PER DIVISI ===== */
    const KEY_ROLE = "bm_kpdjp_role";
    const NAMA_MANAJEMEN = "Management Office";
    /* GANTI kata sandi tiap akun di bawah ini sesuai kebutuhan */
    const AKUN_LOGIN = {
      "Management Office": KATA_SANDI_LOGIN,
      "Engineering": "Engineering#2026",
      "Security": "Security#2026",
      "Housekeeping": "Housekeeping#2026",
      "Banquet": "Banquet#2026",
      "Driver": "Driver#2026",
      "Receptionist": "Receptionist#2026"
    };
    /* Halaman yang boleh dibuka akun divisi (Management Office bebas semua). Surat Izin Vendor: hanya lihat, tidak bisa input/edit */
    const HALAMAN_AKSES_DIVISI = ["personel", "rekap", "pelanggaran", "helpdesk", "buku_saku", "surat_izin_vendor", "kendaraan"];
    let timerAutoKeluar = null;
    const MODE_VENDOR_SIK = /[?&]form=vendor-sik(&|$)/.test(location.search);

    function toggleLihatSandi() {
      var inp = document.getElementById("inputSandiLogin");
      var btn = document.getElementById("btnIntipSandi");
      if (inp.type === "password") {
        inp.type = "text";
        btn.textContent = "Tutup";
      } else {
        inp.type = "password";
        btn.textContent = "Lihat";
      }
    }

    function sudahMelewatiBatasWaktu() {
      var terakhir = parseInt(localStorage.getItem(KEY_AKTIVITAS_TERAKHIR) || "0", 10);
      if (!terakhir) return false;
      return (Date.now() - terakhir) >= BATAS_MS;
    }

    function catatAktivitasDanResetTimer() {
      if (localStorage.getItem(KEY_LOGIN) !== "ya") return;
      if (sudahMelewatiBatasWaktu()) {
        logoutDashboard();
        return;
      }
      localStorage.setItem(KEY_AKTIVITAS_TERAKHIR, String(Date.now()));
      clearTimeout(timerAutoKeluar);
      timerAutoKeluar = setTimeout(logoutDashboard, BATAS_MS);
    }

    function aktifkanPantauanAktivitas() {
      ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"].forEach(function(evt) {
        window.addEventListener(evt, catatAktivitasDanResetTimer, { passive: true });
      });
      document.addEventListener("visibilitychange", function() {
        if (!document.hidden && localStorage.getItem(KEY_LOGIN) === "ya") {
          if (sudahMelewatiBatasWaktu()) logoutDashboard();
          else catatAktivitasDanResetTimer();
        }
      });
      catatAktivitasDanResetTimer();
    }

    function bukaDashboardSesudahLogin() {
      document.getElementById("layarLogin").style.display = "none";
      document.getElementById("kontenDashboard").style.display = "flex";
      terapkanAksesRole();
      aktifkanPantauanAktivitas();
    }

    function cekLoginDashboard() {
      var pilih = (document.getElementById("pilihAksesLogin") || {}).value || "";
      var inputSandi = document.getElementById("inputSandiLogin").value;
      var pesanSalah = document.getElementById("pesanSalahLogin");
      if (pilih && Object.prototype.hasOwnProperty.call(AKUN_LOGIN, pilih) && inputSandi === AKUN_LOGIN[pilih]) {
        localStorage.setItem(KEY_LOGIN, "ya");
        localStorage.setItem(KEY_ROLE, pilih);
        localStorage.setItem(KEY_AKTIVITAS_TERAKHIR, String(Date.now()));
        pesanSalah.style.display = "none";
        bukaDashboardSesudahLogin();
        if (divisiRoleAktif()) muatUlangDataSesuaiRole();
        else { terapkanCacheJumlahGudang(); muatJumlahGudang(true); }
        if (typeof mulaiAutoRefresh === "function") mulaiAutoRefresh();
      } else {
        pesanSalah.textContent = pilih ? "Kata sandi salah. Silakan coba lagi." : "Pilih akses login terlebih dahulu.";
        pesanSalah.style.display = "block";
      }
    }

    function logoutDashboard() {
      clearTimeout(timerAutoKeluar);
      localStorage.removeItem(KEY_LOGIN);
      localStorage.removeItem(KEY_ROLE);
      localStorage.removeItem(KEY_AKTIVITAS_TERAKHIR);
      location.reload();
    }


    /* ===== PEMBATASAN AKSES PER DIVISI (menu, data, dan form tambah/edit) ===== */
    function ambilRoleLogin() {
      try { return localStorage.getItem(KEY_ROLE) || ""; } catch (e) { return ""; }
    }

    function divisiRoleAktif() {
      var r = ambilRoleLogin();
      return (r && r !== NAMA_MANAJEMEN && Object.prototype.hasOwnProperty.call(AKUN_LOGIN, r)) ? r : "";
    }

    function terapkanAksesRole() {
      var role = ambilRoleLogin();
      var dv = divisiRoleAktif();
      var head = document.querySelector(".side-head");
      if (head && role) {
        var pill = document.getElementById("rolePill");
        if (!pill) {
          pill = document.createElement("div");
          pill.id = "rolePill";
          pill.className = "role-pill";
          head.appendChild(pill);
        }
        pill.textContent = dv ? ("Login: " + dv + " • Akses Divisi") : ("Login: " + role + " • Akses Penuh");
      }
      /* Akses penuh (Management Office): menu Kendaraan Dinas tampil di bawah Surat Izin Vendor */
      if (!dv) {
        var grupKdrFull = document.getElementById("grupMenuKendaraan");
        if (grupKdrFull) grupKdrFull.style.display = "";
        var btnTambahKdr = document.getElementById("btnTambahKendaraan");
        if (btnTambahKdr) btnTambahKdr.style.display = "";
        /* Tab Harian / Tahunan / Riwayat hanya untuk akses penuh */
        ["kdrTabs", "kdrFilterHarian", "kdrKpi"].forEach(function(id) {
          var el = document.getElementById(id);
          if (el) el.style.display = "";
        });
        return;
      }

      var petaTombol = {
        personel: "btnMenuDataPersonel", rekap: "btnMenuRekapAbsensi", pelanggaran: "btnMenuPoinPelanggaran",
        helpdesk: "btnMenuHelpdesk", gudang: "btnMenuGudang", buku_saku: "btnMenuBukuSaku",
        surat_izin_vendor: "btnMenuSuratIzinVendor"
      };
      Object.keys(petaTombol).forEach(function(hal) {
        var b = document.getElementById(petaTombol[hal]);
        if (b && b.parentNode && HALAMAN_AKSES_DIVISI.indexOf(hal) === -1) b.parentNode.style.display = "none";
      });

      /* Menu & halaman Kendaraan Dinas hanya untuk akses Driver */
      var grupKendaraan = document.getElementById("grupMenuKendaraan");
      if (grupKendaraan) grupKendaraan.style.display = (dv === "Driver") ? "" : "none";
      if (dv === "Driver") {
        pindahHalaman("kendaraan");
        muatDataKendaraan();
      }
      var btnInputSik = document.getElementById("toggleSikFormBtn");
      if (btnInputSik) btnInputSik.style.display = "none";
      var boxSik = document.getElementById("sikFormSection");
      if (boxSik) boxSik.style.display = "none";
      document.querySelectorAll(".sub-menu-btn[data-sub]").forEach(function(btn) {
        var sub = btn.getAttribute("data-sub") || "";
        var nama = sub.slice(sub.indexOf(":") + 1);
        if (nama !== dv) btn.style.display = "none";
      });
    }

    function pilihAksesDariTile(nama) {
      var s = document.getElementById("pilihAksesLogin");
      if (s) s.value = nama || "";
      document.querySelectorAll(".lg3-tile").forEach(function(t) { t.classList.toggle("aktif", !!nama && t.getAttribute("data-akses") === nama); });
      var e = document.getElementById("pesanSalahLogin");
      if (e) e.style.display = "none";
      var i = document.getElementById("inputSandiLogin");
      if (i && nama) i.focus();
    }

    function muatUlangDataSesuaiRole() {
      try { tampilkanCacheLangsung(); } catch (e) {}
      try { refreshSemuaDataSenyap(); } catch (e) {}
    }

    function kunciSelectDivisi(idSel) {
      var dv = divisiRoleAktif();
      var sel = document.getElementById(idSel);
      if (!dv || !sel) return;
      Array.prototype.slice.call(sel.options).forEach(function(o) {
        if (o.value === "") o.textContent = "Divisi " + dv;
        else if (o.value !== dv) sel.removeChild(o);
      });
    }

    var _prosesDataArrayAsli = prosesDataArray;
    prosesDataArray = function(raw, labelTambahan) {
      var dv = divisiRoleAktif();
      if (dv && Array.isArray(raw)) {
        raw = raw.filter(function(r) { return deteksiDivisiDariRow(r) === dv; });
      }
      return _prosesDataArrayAsli(raw, labelTambahan);
    };

    var _prosesDataPelanggaranAsli = prosesDataPelanggaran;
    prosesDataPelanggaran = function(raw, labelTambahan) {
      var dv = divisiRoleAktif();
      if (dv && Array.isArray(raw)) {
        var setNip = {};
        (Array.isArray(semuaData) ? semuaData : []).forEach(function(p) {
          var n = getNip(p);
          if (n && n !== "-") setNip[String(n).toLowerCase()] = true;
        });
        raw = raw.filter(function(r) {
          if (!r || typeof r !== "object") return false;
          var divRaw = String(r["DIVISI"] || r["Divisi"] || r["divisi"] || r["Devisi"] || r["devisi"] || "").trim();
          var jab = String(r["JABATAN"] || r["Jabatan"] || r["jabatan"] || "").trim();
          if (normalisasiNamaDivisi(divRaw, jab) === dv) return true;
          var nip = String(r["NIP"] || r["nip"] || "").trim().toLowerCase();
          return !!(nip && setNip[nip]);
        });
      }
      return _prosesDataPelanggaranAsli(raw, labelTambahan);
    };

    var _bangunIndeksRekapAsli = bangunIndeksRekap;
    bangunIndeksRekap = function() {
      _bangunIndeksRekapAsli.apply(this, arguments);
      var dv = divisiRoleAktif();
      if (dv && Array.isArray(rekapIndeks)) {
        rekapIndeks = rekapIndeks.filter(function(it) { return it.div === dv; });
        bangunStatusRekap();
      }
    };

    var _bangunDivisiAsliAkses = bangunDivisi;
    bangunDivisi = function() { _bangunDivisiAsliAkses.apply(this, arguments); kunciSelectDivisi("filterDivisi"); };
    var _bangunDivisiPelAsliAkses = bangunDivisiPelanggaran;
    bangunDivisiPelanggaran = function() { _bangunDivisiPelAsliAkses.apply(this, arguments); kunciSelectDivisi("filterDivisiPelanggaran"); };
    var _bangunDivisiRekapAsliAkses = bangunDivisiRekap;
    bangunDivisiRekap = function() { _bangunDivisiRekapAsliAkses.apply(this, arguments); kunciSelectDivisi("filterDivisiRekap"); };

    var _pindahHalamanAsliAkses = pindahHalaman;
    pindahHalaman = function(hal) {
      if (divisiRoleAktif() && HALAMAN_AKSES_DIVISI.indexOf(hal) === -1) hal = "personel";
      return _pindahHalamanAsliAkses(hal);
    };
    var _klikMenuUtamaAsliAkses = klikMenuUtama;
    klikMenuUtama = function(hal) {
      if (divisiRoleAktif() && HALAMAN_AKSES_DIVISI.indexOf(hal) === -1) return;
      return _klikMenuUtamaAsliAkses(hal);
    };
    var _pilihSubMenuDivisiAsliAkses = pilihSubMenuDivisi;
    pilihSubMenuDivisi = function(hal, divisi) {
      var dv = divisiRoleAktif();
      if (dv) divisi = dv;
      return _pilihSubMenuDivisiAsliAkses(hal, divisi);
    };

    var _toggleSikFormAsliAkses = toggleSikForm;
    toggleSikForm = function() {
      if (divisiRoleAktif()) {
        if (typeof showSikAlert === "function") showSikAlert("Akun divisi hanya dapat melihat data Surat Izin Vendor.", false);
        return;
      }
      return _toggleSikFormAsliAkses.apply(this, arguments);
    };
    (function kunciSubmitSik() {
      var f = document.getElementById("sikForm");
      if (f) f.addEventListener("submit", function(e) {
        if (divisiRoleAktif()) { e.preventDefault(); e.stopImmediatePropagation(); }
      }, true);
    })();

    var _bukaFormPersonelAsliAkses = bukaFormPersonel;
    bukaFormPersonel = function(row) {
      _bukaFormPersonelAsliAkses(row);
      var dv = divisiRoleAktif();
      if (!dv || !formAktif) return;
      formAktif.fields.forEach(function(f, i) {
        if (f.k !== "Divisi") return;
        var el = document.getElementById("fm_" + i);
        if (!el) return;
        if (!row) el.value = dv;
        el.readOnly = true;
      });
      var simpanAsli = formAktif.simpan;
      formAktif.simpan = async function(nilai) {
        if (normalisasiNamaDivisi(nilai["Divisi"], nilai["Jabatan"]) !== dv) {
          throw new Error("Anda hanya dapat mengelola data personel divisi " + dv + ".");
        }
        return simpanAsli(nilai);
      };
    };

    var _bukaFormPelanggaranAsliAkses = bukaFormPelanggaran;
    bukaFormPelanggaran = function() {
      _bukaFormPelanggaranAsliAkses();
      var dv = divisiRoleAktif();
      if (!dv || !formAktif) return;
      var simpanAsli = formAktif.simpan;
      formAktif.simpan = async function(nilai) {
        var nip = String(nilai["NIP"] || "").trim();
        var ada = (Array.isArray(semuaData) ? semuaData : []).some(function(r) { return getNip(r) === nip; });
        if (!ada) throw new Error("NIP tidak ditemukan di divisi " + dv + ". Poin pelanggaran hanya dapat ditambahkan untuk personel divisi sendiri.");
        return simpanAsli(nilai);
      };
    };

    if (!MODE_VENDOR_SIK && localStorage.getItem(KEY_LOGIN) === "ya") {
      if (sudahMelewatiBatasWaktu() || !ambilRoleLogin()) logoutDashboard();
      else bukaDashboardSesudahLogin();
    }

    const KOLOM_UTAMA = [
      "Nomor",
      "NIP",
      "Nama Lengkap (Sesuai KTP)",
      "Jabatan",
      "Divisi",
      "Jenis Kelamin",
      "Tempat Lahir",
      "Tanggal Lahir",
      "Usia",
      "Alamat KTP",
      "RT",
      "RW",
      "Kelurahan / Desa",
      "Kecamatan",
      "Kota / Kabupaten",
      "Provinsi",
      "Alamat Tempat Tinggal Selama Bekerja",
      "Nomor KK (Kartu Keluarga)",
      "NIK KTP (Nomor Induk Kependudukan)",
      "NPWP",
      "Nomor Handphone (Whatsapp Aktif)",
      "Golongan Darah",
      "Tinggi Badan",
      "Berat Badan",
      "Nomor BPJS Kesehatan",
      "Nomor BPJS Ketenagakerjaan",
      "Alamat Email",
      "Nomor Rekening Mandiri",
      "Nomor Rekening Bank Lain",
      "Tempat Tinggal Selama Bekerja",
      "Status Perkawinan",
      "Jumlah Tanggungan Anak",
      "Kontak Darurat",
      "Nama Kontak Darurat",
      "Hubungan Dengan Kontak Darurat",
      "Pendidikan Terakhir",
      "Jurusan Pendidikan Terakhir",
      "Nama Sekolah Pendidikan Terakhir",
      "Ukuran Baju",
      "Ukuran Celana",
      "Ukuran Sepatu"
    ];

    const URUTAN_DIVISI = [
      "Management Office",
      "Engineering",
      "Security",
      "Housekeeping",
      "Banquet",
      "Driver",
      "Receptionist"
    ];

    const URL_DATA = "https://script.google.com/macros/s/AKfycbzKrn6vwNSM5hJGywoYmEXzKwA_rjFKeu9YRQq3lcNdYyO6Z0wIgNC2PYU1DmKNtm7l/exec";
    const URL_PELANGGARAN = "ISI_URL_WEB_APP_GAS_POIN_PELANGGARAN_BARU";
    const SPREADSHEET_PELANGGARAN_ID = "1mp5qFE9qHrdBE10tl26hCFV17M97lDdPyYontYdn9BI";
    const GID_PELANGGARAN = "1713267840";
    const CACHE_KEY = "cachePersonelKpdjp2026_v13_jabatan_divisi";
    const CACHE_PELANGGARAN_KEY = "cachePelanggaranKpdjp2026_v10_sheet_baru";
    const DURASI_CACHE_MS = 24 * 60 * 60 * 1000;

    const KOLOM_PELANGGARAN = [
      "No",
      "Kode Pelanggaran",
      "NIP",
      "Nama",
      "Jabatan",
      "Divisi",
      "Tanggal Pelanggaran",
      "Jenis Pelanggaran",
      "Poin Pelanggaran",
      "Total Poin",
      "Keterangan",
      "Status"
    ];

    let modeTema = localStorage.getItem("modeTemaKpdjp") || "auto";
    let filterGenderAktif = "";
    let halamanAktif = "personel";
    let bagianGudangAktif = "";
    let hitungDivisiPersonelTerakhir = {};

    const BATAS_PELANGGARAN_AWAL = 50;
    let batasPelanggaranTampil = BATAS_PELANGGARAN_AWAL;
    let semuaPelanggaran = [];
    let pelanggaranIndeks = [];
    let hasilPelanggaranTerakhir = [];
    let barisPelanggaranDitampilkan = [];
    let grupPelanggaranTerbuka = {};

    function perbaruiBadgeDivisiSidebar(tipe, petaAngka) {
      URUTAN_DIVISI.forEach(function(d) {
        var el = document.querySelector('[data-cnt-' + tipe + '="' + d + '"]');
        if (el) {
          var val = petaAngka && petaAngka[d] !== undefined ? petaAngka[d] : 0;
          el.textContent = String(val);
        }
      });
    }

    function toggleDropdownPelanggaran(kunciGrup, ev) {
      if (ev) ev.stopPropagation();
      if (grupPelanggaranTerbuka[kunciGrup]) {
        delete grupPelanggaranTerbuka[kunciGrup];
      } else {
        grupPelanggaranTerbuka[kunciGrup] = true;
      }
      renderTabelPelanggaran();
    }

    function normalisasiNamaOrang(nama) {
      return String(nama || "")
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }

    function bangunKamussNipPersonel() {
      var kamus = {};
      if (!Array.isArray(semuaData) || !semuaData.length) return kamus;
      for (var i = 0; i < semuaData.length; i++) {
        var r = semuaData[i] || {};
        var nip = getNip(r);
        if (!nip || nip === "-" || nip === "0") continue;
        var namaAsli = String(r["Nama Lengkap (Sesuai KTP)"] || r.Nama || r.nama || "").trim();
        var kNorm = normalisasiNamaOrang(namaAsli);
        if (kNorm && !kamus[kNorm]) {
          kamus[kNorm] = nip;
        }
      }
      return kamus;
    }

    function lengkapiNipPelanggaranDariPersonel() {
      var kamusNip = bangunKamussNipPersonel();
      var keys = Object.keys(kamusNip);
      if (!keys.length || !Array.isArray(semuaPelanggaran) || !semuaPelanggaran.length) return;

      for (var i = 0; i < semuaPelanggaran.length; i++) {
        var row = semuaPelanggaran[i];
        var nipSaatIni = String(row["NIP"] || "").trim();
        if (nipSaatIni && nipSaatIni !== "-" && nipSaatIni !== "0") continue;

        var namaPel = normalisasiNamaOrang(row["Nama"]);
        if (!namaPel) continue;

        if (kamusNip[namaPel]) {
          row["NIP"] = kamusNip[namaPel];
          continue;
        }

        for (var k = 0; k < keys.length; k++) {
          var cand = keys[k];
          if (cand.length >= 5 && (cand.indexOf(namaPel) !== -1 || namaPel.indexOf(cand) !== -1)) {
            row["NIP"] = kamusNip[cand];
            break;
          }
        }
      }
    }

    function segarkanIndeksPelanggaranSetelahNip() {
      if (!Array.isArray(semuaPelanggaran) || !semuaPelanggaran.length) return;
      lengkapiNipPelanggaranDariPersonel();
      pelanggaranIndeks = semuaPelanggaran.map(function(r) {
        var divNorm = normalisasiNamaDivisi(r["Divisi"] || r["Devisi"], r["Jabatan"]);
        var gabungan = [divNorm];
        for (var k = 0; k < KOLOM_PELANGGARAN.length; k++) {
          var v = r[KOLOM_PELANGGARAN[k]];
          if (v) gabungan.push(String(v));
        }
        return {
          raw: r,
          div: divNorm,
          poin: parseAngka(r["Poin Pelanggaran"]),
          teksCari: gabungan.join(" ").toLowerCase()
        };
      });
      if (halamanAktif === "pelanggaran") {
        renderTabelPelanggaran();
      }
    }

    function prosesDataPelanggaran(raw, labelTambahan) {
      semuaPelanggaran = normalisasiBarisPelanggaran(raw);
      lengkapiNipPelanggaranDariPersonel();
      grupPelanggaranTerbuka = {};
      pelanggaranIndeks = semuaPelanggaran.map(function(r, idxRow) {
        var divNorm = normalisasiNamaDivisi(r["Divisi"] || r["Devisi"], r["Jabatan"]);
        var gabungan = [divNorm];
        for (var k = 0; k < KOLOM_PELANGGARAN.length; k++) {
          var v = r[KOLOM_PELANGGARAN[k]];
          if (v) gabungan.push(String(v));
        }
        return {
          raw: r,
          rowOrder: r._rowOrder || (idxRow + 1),
          timestamp: r._timestamp || parseTanggalPelanggaranMs(r["Tanggal Pelanggaran"]),
          div: divNorm,
          poin: parseAngka(r["Poin Pelanggaran"]),
          totalPoin: parseAngka(r["Total Poin"]),
          teksCari: gabungan.join(" ").toLowerCase()
        };
      });

      var kolomPelUrut = urutkanKolomJabatanSebelumDivisi(KOLOM_PELANGGARAN);
      document.getElementById("kepalaTabelPelanggaran").innerHTML = kolomPelUrut.map(function(k) {
        if (k === "Kode Pelanggaran") return '<th title="Kode Pelanggaran">KP</th>';
        if (k === "Poin Pelanggaran" || k === "Total Poin") {
          return '<th style="width:44px;max-width:52px;padding-left:2px;padding-right:2px;text-align:center;font-size:9.5px;line-height:1.15;white-space:normal;">' + escapeHtml(k) + '</th>';
        }
        if (k === "Keterangan" || k === "Status") {
          return '<th style="width:56px;max-width:68px;padding-left:2px;padding-right:2px;text-align:center;font-size:9.5px;line-height:1.15;white-space:normal;">' + escapeHtml(k) + '</th>';
        }
        return "<th>" + escapeHtml(k) + "</th>";
      }).join("");

      bangunDivisiPelanggaran();
      renderTabelPelanggaran(labelTambahan);
    }

    function renderTabelPelanggaran(labelTambahan) {
      var kata = (document.getElementById("cariPelanggaran").value || "").toLowerCase().trim();
      var div = document.getElementById("filterDivisiPelanggaran").value;

      var tersaring = [];
      var totalPoin = 0;
      var setKaryawan = {};
      var grupList = [];
      var petaGrup = {};
      var hitungDivHasil = {};

      for (var i = 0; i < pelanggaranIndeks.length; i++) {
        var item = pelanggaranIndeks[i];
        var okK = !kata || item.teksCari.indexOf(kata) !== -1;
        if (okK && item.div) {
          hitungDivHasil[item.div] = (hitungDivHasil[item.div] || 0) + 1;
        }
        var okD = !div || item.div === div;
        if (okD && okK) {
          tersaring.push(item.raw);
          totalPoin += item.poin;
          var kunciOrang = kunciIdentitasOrang(item.raw);
          if (kunciOrang) setKaryawan[kunciOrang] = true;

          var kunciGrup = kunciOrang || ("row_" + i);
          if (!petaGrup[kunciGrup]) {
            petaGrup[kunciGrup] = {
              key: kunciGrup,
              entries: [],
              jumlahPoin: 0,
              maxTotalSheet: 0,
              latestTs: 0,
              latestOrder: 0
            };
            grupList.push(petaGrup[kunciGrup]);
          }
          petaGrup[kunciGrup].entries.push(item);
          petaGrup[kunciGrup].jumlahPoin += item.poin;
          if (item.totalPoin > petaGrup[kunciGrup].maxTotalSheet) {
            petaGrup[kunciGrup].maxTotalSheet = item.totalPoin;
          }
        }
      }

      perbaruiBadgeDivisiSidebar("pelanggaran", hitungDivHasil);

      for (var gg = 0; gg < grupList.length; gg++) {
        var grpSort = grupList[gg];
        grpSort.entries.sort(function(a, b) {
          if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
          return b.rowOrder - a.rowOrder;
        });
        grpSort.items = grpSort.entries.map(function(e) { return e.raw; });
        grpSort.latestTs = grpSort.entries[0].timestamp;
        grpSort.latestOrder = grpSort.entries[0].rowOrder;
      }

      grupList.sort(function(a, b) {
        if (b.latestTs !== a.latestTs) return b.latestTs - a.latestTs;
        return b.latestOrder - a.latestOrder;
      });

      hasilPelanggaranTerakhir = tersaring;

      var potonganGrup = grupList.slice(0, batasPelanggaranTampil);

      var judul = "Daftar Poin Pelanggaran";
      var infoSampingPel = "";
      if (div) {
        judul += " • " + div;
        infoSampingPel = "— " + Object.keys(setKaryawan).length + " orang (" + tersaring.length + " catatan)";
      } else {
        infoSampingPel = "— " + Object.keys(setKaryawan).length + " orang (" + tersaring.length + " catatan)";
      }
      document.getElementById("judulTabelPelanggaran").textContent = judul;
      document.getElementById("infoDivisiPelanggaranSamping").textContent = infoSampingPel;

      var suffix = labelTambahan ? " " + labelTambahan : "";
      document.getElementById("infoPelanggaran").textContent =
        "Menampilkan " + potonganGrup.length + " dari " + grupList.length + " personel (" + tersaring.length + " catatan pelanggaran cocok, " + semuaPelanggaran.length + " total catatan)" + suffix;

      document.getElementById("valPelTampil").textContent = tersaring.length;
      document.getElementById("valPelTotalPoin").textContent = totalPoin;
      document.getElementById("valPelKaryawan").textContent = Object.keys(setKaryawan).length;
      document.getElementById("valPelSemua").textContent = semuaPelanggaran.length;
      document.getElementById("infoBarisPelanggaran").textContent =
        "Personel tampil: " + potonganGrup.length + " dari " + grupList.length + " (" + tersaring.length + " catatan)";

      var lebihDari50Pel = grupList.length > BATAS_PELANGGARAN_AWAL;
      var masihAdaPel = potonganGrup.length < grupList.length;
      var sudahDiperluasPel = potonganGrup.length > BATAS_PELANGGARAN_AWAL;
      var navPel = document.getElementById("navigasiPelanggaranBawah");
      if (navPel) {
        navPel.style.display = lebihDari50Pel ? "flex" : "none";
        document.getElementById("btnPelTambah").style.display = masihAdaPel ? "inline-block" : "none";
        document.getElementById("btnPelSemua").style.display = masihAdaPel ? "inline-block" : "none";
        document.getElementById("btnPelRingkas").style.display = sudahDiperluasPel ? "inline-block" : "none";
      }

      if (!potonganGrup.length) {
        barisPelanggaranDitampilkan = [];
        document.getElementById("isiTabelPelanggaran").innerHTML =
          "<tr><td colspan='" + KOLOM_PELANGGARAN.length + "' style='text-align:center; padding:18px; color:var(--muted);'>Tidak ada data pelanggaran yang cocok.</td></tr>";
        return;
      }

      barisPelanggaranDitampilkan = [];
      var html = "";

      for (var g = 0; g < potonganGrup.length; g++) {
        var grp = potonganGrup[g];
        var daftar = grp.items;
        var jumlahCatatan = daftar.length;
        var terbuka = Boolean(grupPelanggaranTerbuka[grp.key]);
        var utama = daftar[0];
        var idxUtama = barisPelanggaranDitampilkan.length;
        barisPelanggaranDitampilkan.push(utama);

        var amanKey = grp.key.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
        var tombolDropdown = "";
        if (jumlahCatatan > 1) {
          tombolDropdown = ' <button type="button" class="btn-dd-pel' + (terbuka ? " terbuka" : "") + '" title="' + (terbuka ? "Tutup rincian" : "Lihat " + jumlahCatatan + " pelanggaran") + '" onclick="toggleDropdownPelanggaran(\'' + amanKey + '\', event)">' +
            jumlahCatatan + 'x <span class="panah-dd">▼</span></button>';
        }

        var kolomPelUrut = urutkanKolomJabatanSebelumDivisi(KOLOM_PELANGGARAN);
        var cells = "";
        for (var c = 0; c < kolomPelUrut.length; c++) {
          var col = kolomPelUrut[c];
          var val = utama[col] || "-";
          if (col === "Total Poin") {
            var akumulasiTampil = grp.maxTotalSheet > 0 ? grp.maxTotalSheet : grp.jumlahPoin;
            val = akumulasiTampil > 0 ? String(akumulasiTampil) : val;
          }
          var aman = escapeHtml(val);

          if (col === "No") {
            cells += "<td><span class='cell-nowrap'>" + String(g + 1) + "</span></td>";
          } else if (col === "Kode Pelanggaran") {
            cells += "<td>" + (val !== "-" ? '<span class="badge-gender badge-laki">' + aman + "</span>" : "-") + "</td>";
          } else if (col === "Nama") {
            cells += "<td><div class='nama-wrap-dd'><span class='cell-nama' title='" + aman + "'><span class='avatar'>" + inisial(val) + "</span><span class='nama-teks'>" + aman + "</span></span>" + tombolDropdown + "</div></td>";
          } else if (col === "Poin Pelanggaran" || col === "Total Poin") {
            cells += "<td style='width:44px;max-width:52px;padding-left:2px;padding-right:2px;text-align:center;'><div class='cell-poin-sempit'>" + (val !== "-" && val !== "0" ? '<span class="pel-poin-badge">' + aman + "</span>" : "-") + "</div></td>";
          } else if (col === "Keterangan") {
            var badgeKet = "-";
            if (val !== "-") {
              var kUp = val.toUpperCase();
              var bgKet = kUp.indexOf("SP3") !== -1 ? "background:#fee2e2;color:#b91c1c;" :
                          (kUp.indexOf("SP2") !== -1 ? "background:#ffedd5;color:#c2410c;" :
                          (kUp.indexOf("SP1") !== -1 ? "background:#fef3c7;color:#b45309;" : "background:var(--pill-bg);color:var(--pill-text);"));
              badgeKet = '<span class="badge-gender" style="' + bgKet + '">' + aman + "</span>";
            }
            cells += "<td style='width:56px;max-width:68px;padding-left:2px;padding-right:2px;text-align:center;'><div class='cell-ket-sempit'>" + badgeKet + "</div></td>";
          } else if (col === "Status") {
            cells += "<td style='width:56px;max-width:68px;padding-left:2px;padding-right:2px;text-align:center;'><div class='cell-status-sempit'>" + formatSel("Status", val, g + 1) + "</div></td>";
          } else if (col === "Jenis Pelanggaran") {
            var teksJenis = jumlahCatatan > 1 && !terbuka
              ? escapeHtml(val) + ' <span style="color:var(--muted); font-size:11px;">(+' + (jumlahCatatan - 1) + ' lainnya)</span>'
              : aman;
            cells += "<td><div class='cell-jenis-pel' title='" + aman + "'>" + teksJenis + "</div></td>";
          } else if (col === "Jabatan") {
            cells += "<td><div class='cell-pendek' title='" + aman + "'>" + aman + "</div></td>";
          } else {
            cells += "<td><span class='cell-nowrap' title='" + aman + "'>" + aman + "</span></td>";
          }
        }
        html += '<tr class="data-row" data-pel-idx="' + idxUtama + '">' + cells + "</tr>";

        if (jumlahCatatan > 1 && terbuka) {
          for (var s = 1; s < daftar.length; s++) {
            var subRow = daftar[s];
            var idxSub = barisPelanggaranDitampilkan.length;
            barisPelanggaranDitampilkan.push(subRow);

            var subCells = "";
            for (var sc = 0; sc < kolomPelUrut.length; sc++) {
              var sCol = kolomPelUrut[sc];
              var sVal = subRow[sCol] || "-";
              var sAman = escapeHtml(sVal);
              if (sCol === "No") {
                subCells += "<td><span class='cell-nowrap'>" + (g + 1) + "." + (s + 1) + "</span></td>";
              } else if (sCol === "Kode Pelanggaran") {
                subCells += "<td>" + (sVal !== "-" ? '<span class="badge-gender badge-laki">' + sAman + "</span>" : "-") + "</td>";
              } else if (sCol === "Nama") {
                subCells += "<td><span style='color:var(--muted); font-size:11px; padding-left:14px;'>↳ Riwayat ke-" + (jumlahCatatan - s) + "</span></td>";
              } else if (sCol === "Poin Pelanggaran" || sCol === "Total Poin") {
                subCells += "<td style='width:44px;max-width:52px;padding-left:2px;padding-right:2px;text-align:center;'><div class='cell-poin-sempit'>" + (sVal !== "-" && sVal !== "0" ? '<span class="pel-poin-badge">' + sAman + "</span>" : "-") + "</div></td>";
              } else if (sCol === "Keterangan") {
                subCells += "<td style='width:56px;max-width:68px;padding-left:2px;padding-right:2px;text-align:center;'><div class='cell-ket-sempit'><span class='cell-nowrap' style='max-width:none;'>" + sAman + "</span></div></td>";
              } else if (sCol === "Status") {
                subCells += "<td style='width:56px;max-width:68px;padding-left:2px;padding-right:2px;text-align:center;'><div class='cell-status-sempit'>" + formatSel("Status", sVal, s + 1) + "</div></td>";
              } else if (sCol === "Jenis Pelanggaran") {
                subCells += "<td><div class='cell-jenis-pel' title='" + sAman + "'>" + sAman + "</div></td>";
              } else if (sCol === "Jabatan") {
                subCells += "<td><div class='cell-pendek' title='" + sAman + "'>" + sAman + "</div></td>";
              } else {
                subCells += "<td><span class='cell-nowrap' title='" + sAman + "'>" + sAman + "</span></td>";
              }
            }
            html += '<tr class="data-row sub-pel-row" data-pel-idx="' + idxSub + '">' + subCells + "</tr>";
          }
        }
      }
      document.getElementById("isiTabelPelanggaran").innerHTML = html;
    }

    function parseCsvBaris(teks) {
      var hasil = [], baris = [], sel = "", dalamKutipan = false;
      for (var i = 0; i < teks.length; i++) {
        var ch = teks[i], next = teks[i + 1];
        if (ch === '"') {
          if (dalamKutipan && next === '"') { sel += '"'; i++; }
          else { dalamKutipan = !dalamKutipan; }
        } else if (ch === "," && !dalamKutipan) {
          baris.push(sel.trim()); sel = "";
        } else if ((ch === "\n" || (ch === "\r" && next === "\n")) && !dalamKutipan) {
          if (ch === "\r") i++;
          baris.push(sel.trim()); hasil.push(baris); baris = []; sel = "";
        } else if (ch === "\r" && !dalamKutipan) {
          baris.push(sel.trim()); hasil.push(baris); baris = []; sel = "";
        } else {
          sel += ch;
        }
      }
      if (sel.length > 0 || baris.length > 0) { baris.push(sel.trim()); hasil.push(baris); }
      return hasil;
    }

    function ambilPelanggaranViaGviz() {
      var urlCsv =
        "https://docs.google.com/spreadsheets/d/" +
        SPREADSHEET_PELANGGARAN_ID +
        "/gviz/tq?tqx=out:csv&gid=" +
        GID_PELANGGARAN +
        "&t=" +
        Date.now();

      return fetch(urlCsv, { redirect: "follow" })
        .then(function(res) {
          if (!res.ok) throw new Error("GViz HTTP " + res.status);
          return res.text();
        })
        .then(function(csvText) {
          if (!csvText || csvText.trim().indexOf("<!DOCTYPE") === 0 || csvText.trim().indexOf("<html") === 0) {
            throw new Error("Spreadsheet belum dapat dibaca publik.");
          }
          var matriks = parseCsvBaris(csvText);
          var idxHeader = -1;
          for (var r = 0; r < matriks.length; r++) {
            var rowLower = matriks[r].map(function(c) { return String(c || "").trim().toLowerCase(); });
            if (rowLower.indexOf("no") !== -1 && (rowLower.indexOf("nama") !== -1 || rowLower.indexOf("nip") !== -1)) {
              idxHeader = r;
              break;
            }
          }
          if (idxHeader === -1) return [];
          var headers = matriks[idxHeader].map(function(h) { return String(h || "").trim(); });
          var listObj = [];
          for (var i = idxHeader + 1; i < matriks.length; i++) {
            var row = matriks[i], obj = {};
            for (var c = 0; c < headers.length; c++) {
              if (headers[c]) obj[headers[c]] = String(row[c] ?? "").trim();
            }
            var namaCek = String(obj["NAMA"] || obj["Nama"] || "").trim();
            var namaLower = namaCek.toLowerCase();
            if (!namaCek || namaLower === "total" || namaLower === "jumlah" || namaLower.indexOf("grand total") === 0) continue;
            if (!obj["No"] && !obj["NO"]) obj["No"] = String(listObj.length + 1);
            listObj.push(obj);
          }
          return listObj;
        });
    }

    async function muatPelanggaran(paksaSegar, senyap) {
      var btn = document.getElementById("btnRefreshPelanggaran");
      if (!paksaSegar) {
        try {
          var rawCache = localStorage.getItem(CACHE_PELANGGARAN_KEY);
          if (rawCache) {
            var parsed = JSON.parse(rawCache);
            if (parsed && Array.isArray(parsed.data) && parsed.data.length && (Date.now() - (parsed.ts || 0)) < DURASI_CACHE_MS) {
              prosesDataPelanggaran(parsed.data, "(dari cache)");
              return;
            }
          }
        } catch (e) {}
      }

      if (btn) btn.disabled = true;
      if (!senyap) document.getElementById("infoPelanggaran").textContent = "Memuat seluruh data pelanggaran dari sheet POIN PELANGGARAN...";

      var raw = [];
      var sumber = "(data terbaru)";

      if (URL_PELANGGARAN && URL_PELANGGARAN.indexOf("ISI_URL_") !== 0) {
        try {
          var res = await fetchDenganBatasWaktu(URL_PELANGGARAN, 5500);
          if (res.ok) {
            var json = await res.json();
            if (json && !json.error && json.status !== "error") raw = ekstrakArrayPelanggaran(json);
          }
        } catch (e) { raw = []; }
      }

      if (!raw.length) {
        try {
          raw = await ambilPelanggaranViaGviz();
          sumber = "(via sheet POIN PELANGGARAN)";
        } catch (e) { raw = []; }
      }

      if (raw.length) {
        try { localStorage.setItem(CACHE_PELANGGARAN_KEY, JSON.stringify({ ts: Date.now(), data: raw })); } catch (e) {}
        prosesDataPelanggaran(raw, sumber);
      } else if (semuaPelanggaran.length) {
      } else {
        document.getElementById("infoPelanggaran").textContent =
          "Data pelanggaran belum terbaca. Pastikan URL_PELANGGARAN sudah diisi atau spreadsheet diatur 'Anyone with the link can view'.";
        prosesDataPelanggaran([], "");
      }

      if (btn) btn.disabled = false;
    }

    const BATAS_AWAL = 50;
    let batasTampil = BATAS_AWAL;
    let timerKetik = null;
    let semuaData = [];
    let dataIndeks = [];
    let hasilTerakhir = [];
    let barisDitampilkan = [];
    let kolomList = KOLOM_UTAMA.slice();
    let dataModalAktif = null;

    function normalisasiNamaDivisi(divRaw, jabatanRaw) {
      var raw = String(divRaw || "").trim();
      var lower = raw.toLowerCase();

      if (lower) {
        if (lower.indexOf("management") !== -1 || lower.indexOf("office") !== -1 || lower === "mo" || lower.indexOf("tr & sdm") !== -1 || lower.indexOf("tr&sdm") !== -1 || lower === "tr" || lower === "sdm") {
          return "Management Office";
        }
        if (lower.indexOf("eng") !== -1 || lower.indexOf("teknisi") !== -1 || lower.indexOf("mep") !== -1) {
          return "Engineering";
        }
        if (lower.indexOf("sec") !== -1 || lower.indexOf("satpam") !== -1 || lower.indexOf("keamanan") !== -1 || lower.indexOf("pengamanan") !== -1) {
          return "Security";
        }
        if (lower.indexOf("house") !== -1 || lower.indexOf("clean") !== -1 || lower.indexOf("kebersihan") !== -1 || lower === "hk" || lower === "cs") {
          return "Housekeeping";
        }
        if (lower.indexOf("banquet") !== -1 || lower.indexOf("meeting") !== -1 || lower.indexOf("pantry") !== -1) {
          return "Banquet";
        }
        if (lower.indexOf("driver") !== -1 || lower.indexOf("sopir") !== -1 || lower.indexOf("pengemudi") !== -1) {
          return "Driver";
        }
        if (lower.indexOf("resep") !== -1 || lower.indexOf("reception") !== -1 || lower.indexOf("front office") !== -1) {
          return "Receptionist";
        }
      }

      return deteksiDivisiDariJabatan(jabatanRaw);
    }

    function deteksiDivisiDariRow(r) {
      if (!r || typeof r !== "object") return "";
      var kolomDivisi = String(
        r["Divisi"] || r["divisi"] || r["Devisi"] || r["devisi"] ||
        r["Departemen"] || r["departemen"] || r["Unit"] || r["Bagian"] || ""
      ).trim();
      if (kolomDivisi) {
        var norm = normalisasiNamaDivisi(kolomDivisi, r.Jabatan || r.jabatan || "");
        if (norm) return norm;
      }
      var jabatan = String(r.Jabatan || r.jabatan || "").trim();
      var gabung = (kolomDivisi + " " + jabatan).toLowerCase().trim();
      if (!gabung) return "";

      if (
        gabung.indexOf("sec") !== -1 || gabung.indexOf("satpam") !== -1 ||
        gabung.indexOf("guard") !== -1 || gabung.indexOf("pengamanan") !== -1 ||
        gabung.indexOf("keamanan") !== -1 || gabung.indexOf("danru") !== -1 ||
        gabung.indexOf("komandan regu") !== -1 || gabung.indexOf("waka") !== -1 ||
        gabung.indexOf("patroli") !== -1 || gabung.indexOf("posko") !== -1 ||
        gabung.indexOf("cctv") !== -1 || gabung.indexOf("k9") !== -1 ||
        gabung.indexOf("pkd") !== -1 || gabung.indexOf("pamdal") !== -1 ||
        gabung.indexOf("sekuriti") !== -1
      ) return "Security";

      if (
        gabung.indexOf("eng") !== -1 || gabung.indexOf("teknisi") !== -1 ||
        gabung.indexOf("mep") !== -1 || gabung.indexOf("hvac") !== -1 ||
        gabung.indexOf("bas") !== -1 || gabung.indexOf("listrik") !== -1 ||
        gabung.indexOf("mekanikal") !== -1 || gabung.indexOf("elektrikal") !== -1 ||
        gabung.indexOf("plumbing") !== -1 || gabung.indexOf("genset") !== -1 ||
        gabung.indexOf("lift") !== -1 || gabung.indexOf("sipil") !== -1
      ) return "Engineering";

      if (
        gabung.indexOf("house") !== -1 || gabung.indexOf("clean") !== -1 ||
        gabung.indexOf("kebersihan") !== -1 || gabung.indexOf("gondola") !== -1 ||
        gabung.indexOf("gardener") !== -1 || gabung.indexOf("taman") !== -1 ||
        gabung.indexOf("pest") !== -1 || / hk /.test(gabung) || / cs /.test(gabung)
      ) return "Housekeeping";

      if (
        gabung.indexOf("banquet") !== -1 || gabung.indexOf("meeting") !== -1 ||
        gabung.indexOf("rapat") !== -1 || gabung.indexOf("pramusaji") !== -1 ||
        gabung.indexOf("pantry") !== -1 || gabung.indexOf("waiter") !== -1
      ) return "Banquet";

      if (
        gabung.indexOf("driver") !== -1 || gabung.indexOf("sopir") !== -1 ||
        gabung.indexOf("pengemudi") !== -1
      ) return "Driver";

      if (
        gabung.indexOf("resep") !== -1 || gabung.indexOf("reception") !== -1 ||
        gabung.indexOf("front office") !== -1 || gabung.indexOf("operator") !== -1
      ) return "Receptionist";

      if (
        gabung.indexOf("building manager") !== -1 || gabung.indexOf("assistant building") !== -1 ||
        gabung.indexOf("management") !== -1 || gabung.indexOf("office") !== -1 ||
        gabung.indexOf("admin") !== -1 || / tr /.test(gabung) ||
        gabung.indexOf("sdm") !== -1 || gabung.indexOf("finance") !== -1 ||
        gabung.indexOf("akuntansi") !== -1 || gabung.indexOf("facility") !== -1 ||
        gabung.indexOf("hse") !== -1 || gabung.indexOf("k3") !== -1 ||
        gabung.indexOf("logistik") !== -1 || gabung.indexOf("gudang") !== -1 ||
        / mo /.test(gabung)
      ) return "Management Office";

      return "";
    }

    function deteksiDivisiDariJabatan(jabatan) {
      return deteksiDivisiDariRow({ Jabatan: jabatan });
    }

    function getGender(row) {
      return String(row["Jenis Kelamin"] || row["jenis kelamin"] || "").trim().toLowerCase();
    }

    function getNip(row) {
      return String(row.NIP || row.nip || "").trim();
    }

    function getEmail(row) {
      return String(row["Alamat Email"] || row.Email || row.email || "").trim();
    }

    function inisial(teks) {
      var kata = String(teks || "PR").trim().split(/\s+/).filter(Boolean);
      if (!kata.length) return "PR";
      if (kata.length === 1) return kata[0].slice(0, 2).toUpperCase();
      return ((kata[0][0] || "") + (kata[1][0] || "")).toUpperCase();
    }

    function urutkanKolomJabatanSebelumDivisi(arr) {
      var list = Array.isArray(arr) ? arr.slice() : [];
      var idxJab = -1, idxDiv = -1;
      for (var i = 0; i < list.length; i++) {
        var low = String(list[i] || "").trim().toLowerCase();
        if (low === "jabatan") idxJab = i;
        if (low === "divisi" || low === "devisi") idxDiv = i;
      }
      if (idxJab !== -1 && idxDiv !== -1 && idxJab > idxDiv) {
        var colJab = list.splice(idxJab, 1)[0];
        var newIdxDiv = -1;
        for (var j = 0; j < list.length; j++) {
          var low2 = String(list[j] || "").trim().toLowerCase();
          if (low2 === "divisi" || low2 === "devisi") { newIdxDiv = j; break; }
        }
        if (newIdxDiv !== -1) {
          list.splice(newIdxDiv, 0, colJab);
        }
      }
      return list;
    }

    function susunDaftarKolom() {
      return urutkanKolomJabatanSebelumDivisi(KOLOM_UTAMA);
    }

    function prosesDataArray(raw, labelTambahan) {
      semuaData = Array.isArray(raw) ? raw : [];
      kolomList = susunDaftarKolom();
      document.getElementById("kepalaTabel").innerHTML = kolomList.map(function(k) { return "<th>" + k + "</th>"; }).join("");

      dataIndeks = semuaData.map(function(r) {
        var divKat = deteksiDivisiDariRow(r);
        if (r && typeof r === "object") {
          r._divTerdeteksi = divKat;
        }
        var genderNorm = getGender(r);
        var isLaki = genderNorm.indexOf("laki") !== -1;
        var isPerempuan = !isLaki && genderNorm.indexOf("perempuan") !== -1;

        var gabungan = [divKat];
        for (var k = 0; k < kolomList.length; k++) {
          var v = r[kolomList[k]];
          if (v !== undefined && v !== null && v !== "") {
            gabungan.push(String(v));
          }
        }

        return {
          raw: r,
          div: divKat,
          isLaki: isLaki,
          isPerempuan: isPerempuan,
          teksCari: gabungan.join(" ").toLowerCase()
        };
      });

      bangunDivisi();
      bangunDivisiPelanggaran();
      segarkanIndeksPelanggaranSetelahNip();
      tampil(labelTambahan);
    }

    function bangunDivisi() {
      var hitung = {};
      for (var i = 0; i < dataIndeks.length; i++) {
        var d = dataIndeks[i].div;
        if (d && URUTAN_DIVISI.indexOf(d) !== -1) {
          hitung[d] = (hitung[d] || 0) + 1;
        }
      }
      hitungDivisiPersonelTerakhir = hitung;
      perbaruiBadgeDivisiSidebar("personel", hitung);
      var listDiv = URUTAN_DIVISI.filter(function(d) { return hitung[d] > 0; });
      var divAktif = document.getElementById("filterDivisi").value;
      if (divAktif && URUTAN_DIVISI.indexOf(divAktif) === -1) {
        divAktif = "";
      }

      document.getElementById("kpiTotalPersonel").textContent = semuaData.length;

      document.getElementById("filterDivisi").innerHTML = '<option value="">Semua Divisi (' + semuaData.length + ')</option>' +
        listDiv.map(function(d) { return '<option value="' + d + '">' + d + ' (' + hitung[d] + ')</option>'; }).join("");
      document.getElementById("filterDivisi").value = divAktif;

      document.getElementById("kartuDivisi").innerHTML = "";
      sinkronSubMenuAktif();
    }

    function pilihDivisi(d) {
      batasTampil = BATAS_AWAL;
      document.getElementById("filterDivisi").value = d;
      sinkronSubMenuAktif();
      tampil();
    }

    function bacaCache() {
      try {
        var rawCache = localStorage.getItem(CACHE_KEY);
        if (!rawCache) return { ada: false, segar: false };
        var parsed = JSON.parse(rawCache);
        if (parsed && Array.isArray(parsed.data) && parsed.data.length) {
          var umur = Date.now() - (parsed.ts || 0);
          var masihSegar = umur < DURASI_CACHE_MS;
          prosesDataArray(parsed.data, masihSegar ? "(dari cache)" : "(menyegarkan di latar belakang...)");
          return { ada: true, segar: masihSegar };
        }
      } catch (e) {}
      return { ada: false, segar: false };
    }

    function fetchDenganBatasWaktu(url, ms) {
      var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = controller ? setTimeout(function() { controller.abort(); }, ms) : null;
      var sep = url.indexOf("?") === -1 ? "?" : "&";
      return fetch(url + sep + "t=" + Date.now(), {
        method: "GET",
        redirect: "follow",
        signal: controller ? controller.signal : undefined
      }).finally(function() {
        if (timer) clearTimeout(timer);
      });
    }

    async function muat(paksaSegar, senyap) {
      var btnRefresh = document.getElementById("btnRefresh");
      var adaCacheAwal = false;

      if (!paksaSegar) {
        var statusCache = bacaCache();
        adaCacheAwal = statusCache.ada;
        if (statusCache.ada && statusCache.segar) {
          return;
        }
      } else if (!senyap) {
        document.getElementById("infoStats").textContent = "Memuat data personel terbaru...";
      }

      if (btnRefresh) btnRefresh.disabled = true;

      try {
        var res = await fetchDenganBatasWaktu(URL_DATA, 5500);
        if (!res.ok) throw new Error("HTTP " + res.status);
        var json = await res.json();
        var raw = Array.isArray(json) ? json : (Array.isArray(json && json.data) ? json.data : []);
        if (!raw.length) throw new Error("Data kosong");
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: raw }));
        } catch (e) {}
        prosesDataArray(raw, "(data terbaru)");
      } catch (e) {
        if (adaCacheAwal || semuaData.length) {
          tampil("(pakai cache)");
        } else {
          document.getElementById("infoStats").textContent = "Server sedang lambat merespons. Klik Refresh Data untuk mencoba lagi.";
        }
      } finally {
        if (btnRefresh) btnRefresh.disabled = false;
      }
    }

    function tampilkanSemuaPersonelPer50() {
      pindahHalaman("personel");
      filterGenderAktif = "";
      document.getElementById("filterGender").value = "";
      document.getElementById("filterDivisi").value = "";
      document.getElementById("cari").value = "";
      batasTampil = BATAS_AWAL;
      sinkronSubMenuAktif();
      tampil();
    }

    function pilihGender(g) {
      filterGenderAktif = g || "";
      document.getElementById("filterGender").value = filterGenderAktif;
      batasTampil = BATAS_AWAL;
      tampil();
    }

    function toggleGender(g) {
      if (filterGenderAktif === g) pilihGender("");
      else pilihGender(g);
    }

    function perbaruiStatusGenderUI() {
      document.getElementById("kpiCardLaki").classList.toggle("aktif", filterGenderAktif === "laki");
      document.getElementById("kpiCardPerempuan").classList.toggle("aktif", filterGenderAktif === "perempuan");
      document.getElementById("kpiCardSemua").classList.toggle("aktif", filterGenderAktif === "");

      var divAktif = document.getElementById("filterDivisi").value;
      var tanpaFilterLain = !filterGenderAktif && !divAktif && !document.getElementById("cari").value.trim();
      document.getElementById("kpiCardTotalPersonel").classList.toggle("aktif", tanpaFilterLain);

      var judul = "Daftar Personel";
      var samping = "";
      if (divAktif) {
        judul += " • " + divAktif;
        var jmlDiv = hitungDivisiPersonelTerakhir[divAktif] || 0;
        samping = "— " + jmlDiv + " personel";
      } else {
        samping = "— Total " + semuaData.length + " personel";
      }
      if (filterGenderAktif === "laki") judul += " • Laki - Laki";
      else if (filterGenderAktif === "perempuan") judul += " • Perempuan";
      document.getElementById("judulTabel").textContent = judul;
      document.getElementById("infoDivisiSamping").textContent = samping;
    }

    function muatLebihBanyak() {
      batasTampil += 50;
      tampil();
    }

    function tampilkanSemuaBaris() {
      batasTampil = hasilTerakhir.length || semuaData.length;
      tampil();
    }

    function ringkasKeAwal() {
      batasTampil = BATAS_AWAL;
      tampil();
    }

    function tutupModal() {
      document.getElementById("modal").classList.remove("aktif");
      dataModalAktif = null;
    }

    function salinNilai(jenis) {
      if (!dataModalAktif) return;
      var nilai = jenis === "nip" ? getNip(dataModalAktif) : getEmail(dataModalAktif);
      if (!nilai) {
        alert(jenis === "nip" ? "NIP kosong." : "Email kosong.");
        return;
      }
      navigator.clipboard.writeText(nilai).then(function() {
        alert((jenis === "nip" ? "NIP " : "Email ") + nilai + " berhasil disalin.");
      });
    }

    function escapeHtml(teks) {
      return String(teks || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function formatSel(kolom, nilai, nomorUrut) {
      var kl = kolom.toLowerCase();
      var teks = String(nilai || "").trim();
      var aman = escapeHtml(teks || "-");

      if (kl === "divisi" || kl === "devisi") {
        var hasilDiv = teks && teks !== "-" ? teks : (nilai && nilai._divTerdeteksi ? nilai._divTerdeteksi : "-");
        var amanDiv = escapeHtml(hasilDiv);
        return '<span class="cell-nowrap" title="' + amanDiv + '">' + amanDiv + '</span>';
      }
      if (kl === "nomor") {
        return '<span class="cell-nowrap">' + (teks ? escapeHtml(teks) : nomorUrut) + '</span>';
      }
      if (kl.indexOf("nama lengkap") !== -1 || kl === "nama") {
        if (!teks) return "-";
        return '<span class="cell-nama" title="' + aman + '"><span class="avatar">' + inisial(teks) + '</span><span class="nama-teks">' + aman + '</span></span>';
      }
      if (kl === "jenis kelamin") {
        var gKecil = teks.toLowerCase();
        if (gKecil.indexOf("laki") !== -1) {
          return '<span class="badge-gender badge-laki">' + aman + '</span>';
        }
        if (gKecil.indexOf("perempuan") !== -1) {
          return '<span class="badge-gender badge-perempuan">' + aman + '</span>';
        }
        return '<span class="cell-nowrap">' + aman + '</span>';
      }
      if (kl.indexOf("alamat") !== -1) {
        return '<div class="cell-wrap" title="' + aman + '">' + aman + '</div>';
      }
      if (kl.indexOf("sekolah") !== -1 || kl.indexOf("jurusan") !== -1 || kl.indexOf("jabatan") !== -1) {
        return '<div class="cell-pendek" title="' + aman + '">' + aman + '</div>';
      }
      return '<span class="cell-nowrap" title="' + aman + '">' + aman + '</span>';
    }

    function tampil(labelTambahan) {
      var kata = document.getElementById("cari").value.toLowerCase().trim();
      var div = document.getElementById("filterDivisi").value;
      var stVal = (document.getElementById("filterStatus") && document.getElementById("filterStatus").value) || "";

      var hitungDivHasil = {};
      var saringTanpaGender = [];
      var jmlLaki = 0;
      var jmlPerempuan = 0;

      for (var i = 0; i < dataIndeks.length; i++) {
        var item = dataIndeks[i];
        var okK = !kata || item.teksCari.indexOf(kata) !== -1;
        var stItem = String((item.raw && item.raw["Status"]) || "").trim() || "__kosong__";
        var okS = !stVal || stItem === stVal;
        var okG = !filterGenderAktif ||
          (filterGenderAktif === "laki" && item.isLaki) ||
          (filterGenderAktif === "perempuan" && item.isPerempuan);

        if (okK && okS && okG && item.div) {
          hitungDivHasil[item.div] = (hitungDivHasil[item.div] || 0) + 1;
        }

        var okD = !div || item.div === div;
        if (okD && okK && okS) {
          saringTanpaGender.push(item);
          if (item.isLaki) jmlLaki++;
          else if (item.isPerempuan) jmlPerempuan++;
        }
      }

      perbaruiBadgeDivisiSidebar("personel", hitungDivHasil);

      var saringRaw = [];
      for (var j = 0; j < saringTanpaGender.length; j++) {
        var it = saringTanpaGender[j];
        if (filterGenderAktif === "laki" && !it.isLaki) continue;
        if (filterGenderAktif === "perempuan" && !it.isPerempuan) continue;
        saringRaw.push(it.raw);
      }

      hasilTerakhir = saringRaw;
      perbaruiStatusGenderUI();

      var barisPotongan = saringRaw.slice(0, batasTampil);
      barisDitampilkan = barisPotongan;
      var suffix = labelTambahan ? " " + labelTambahan : "";
      var labelGender = filterGenderAktif === "laki" ? " [Laki - Laki]" : (filterGenderAktif === "perempuan" ? " [Perempuan]" : "");

      document.getElementById("infoStats").textContent = "Menampilkan " + barisPotongan.length + " dari " + saringRaw.length + " data cocok" + labelGender + " (" + semuaData.length + " total personel)" + suffix;
      document.getElementById("kpiTampil").textContent = saringRaw.length;
      document.getElementById("kpiLaki").textContent = jmlLaki;
      document.getElementById("kpiPerempuan").textContent = jmlPerempuan;
      document.getElementById("kpiTotalPersonel").textContent = semuaData.length;
      document.getElementById("infoBarisTabel").textContent = "Baris tampil: " + barisPotongan.length + " dari " + saringRaw.length;

      var lebihDari50 = saringRaw.length > BATAS_AWAL;
      var masihAda = barisPotongan.length < saringRaw.length;
      var sudahDiperluas = barisPotongan.length > BATAS_AWAL;

      document.getElementById("navigasiBawah").style.display = lebihDari50 ? "flex" : "none";
      document.getElementById("btnBawahTambah").style.display = masihAda ? "inline-block" : "none";
      document.getElementById("btnBawahSemua").style.display = masihAda ? "inline-block" : "none";
      document.getElementById("btnBawahRingkas").style.display = sudahDiperluas ? "inline-block" : "none";

      var listTr = new Array(barisPotongan.length);
      for (var p = 0; p < barisPotongan.length; p++) {
        var r = barisPotongan[p];
        var listTd = new Array(kolomList.length);
        for (var c = 0; c < kolomList.length; c++) {
          var k = kolomList[c];
          var nilaiSel = (k.toLowerCase() === "divisi" || k.toLowerCase() === "devisi")
            ? (r[k] || r._divTerdeteksi || "")
            : r[k];
          listTd[c] = "<td>" + formatSel(k, nilaiSel, p + 1) + "</td>";
        }
        listTr[p] = '<tr class="data-row" data-idx="' + p + '">' + listTd.join("") + "</tr>";
      }
      document.getElementById("isiTabel").innerHTML = listTr.join("");
    }

    document.getElementById("isiTabel").addEventListener("click", function(e) {
      var tr = e.target.closest("tr.data-row[data-idx]");
      if (!tr) return;
      var idx = parseInt(tr.getAttribute("data-idx"), 10);
      var r = barisDitampilkan[idx];
      if (!r) return;
      dataModalAktif = r;
      var nama = r["Nama Lengkap (Sesuai KTP)"] || r.Nama || "Detail Personel";
      document.getElementById("modalJudul").textContent = nama;
      document.getElementById("detailIsi").innerHTML = kolomList.map(function(k) {
        return "<p style='margin:6px 0;'><b>" + escapeHtml(k) + ":</b> " + escapeHtml(r[k] || "-") + "</p>";
      }).join("");
      document.getElementById("modalAksiPersonel").style.display = "flex";
      document.getElementById("modalAksiUmum").style.display = "none";
      document.getElementById("modal").classList.add("aktif");
    });

    document.getElementById("isiTabelPelanggaran").addEventListener("click", function(e) {
      if (e.target.closest(".btn-dd-pel")) return;
      var tr = e.target.closest("tr.data-row[data-pel-idx]");
      if (!tr) return;
      var idx = parseInt(tr.getAttribute("data-pel-idx"), 10);
      var r = barisPelanggaranDitampilkan[idx];
      if (!r) return;
      dataModalAktif = null;
      document.getElementById("modalJudul").textContent = r["Nama"] || "Detail Pelanggaran";
      document.getElementById("detailIsi").innerHTML = urutkanKolomJabatanSebelumDivisi(KOLOM_PELANGGARAN).map(function(k) {
        return "<p style='margin:6px 0;'><b>" + escapeHtml(k) + ":</b> " + escapeHtml(r[k] || "-") + "</p>";
      }).join("");
      document.getElementById("modalAksiPersonel").style.display = "none";
      document.getElementById("modalAksiUmum").style.display = "flex";
      document.getElementById("modal").classList.add("aktif");
    });

    document.getElementById("cari").addEventListener("input", function() {
      batasTampil = BATAS_AWAL;
      clearTimeout(timerKetik);
      timerKetik = setTimeout(tampil, 120);
    });
    document.getElementById("filterDivisi").addEventListener("change", function(e) { pilihDivisi(e.target.value); });

    function parseAngka(val) {
      var n = parseFloat(String(val || "0").replace(/[^0-9.-]/g, ""));
      return isNaN(n) ? 0 : n;
    }

    function kunciIdentitasOrang(r) {
      if (!r || typeof r !== "object") return "";
      var nip = String(r["NIP"] || r["nip"] || "").trim();
      var nama = normalisasiNamaOrang(r["Nama"] || r["Nama Lengkap (Sesuai KTP)"] || r["nama"] || "");
      if (nip && nip !== "-" && nip !== "0") return "nip_" + nip.toLowerCase();
      if (nama) return "nama_" + nama;
      return "";
    }

    function parseTanggalPelanggaranMs(teks) {
      var s = String(teks || "").trim();
      if (!s || s === "-") return 0;
      var bulanMap = {
        januari: 0, jan: 0, februari: 1, feb: 1, maret: 2, mar: 2,
        april: 3, apr: 3, mei: 4, juni: 5, jun: 5, juli: 6, jul: 6,
        agustus: 7, agu: 7, agt: 7, september: 8, sep: 8, okt: 9, oktober: 9,
        november: 10, nov: 10, desember: 11, des: 11
      };
      var mIndo = s.match(/^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})/);
      if (mIndo && bulanMap[mIndo[2].toLowerCase()] !== undefined) {
        return new Date(parseInt(mIndo[3], 10), bulanMap[mIndo[2].toLowerCase()], parseInt(mIndo[1], 10)).getTime();
      }
      var mSlash = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
      if (mSlash) {
        return new Date(parseInt(mSlash[3], 10), parseInt(mSlash[2], 10) - 1, parseInt(mSlash[1], 10)).getTime();
      }
      var mIso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (mIso) {
        return new Date(parseInt(mIso[1], 10), parseInt(mIso[2], 10) - 1, parseInt(mIso[3], 10)).getTime();
      }
      return 0;
    }

    function ekstrakArrayPelanggaran(json) {
      if (!json) return [];
      if (Array.isArray(json.rows) && json.rows.length) return json.rows;
      if (Array.isArray(json.data) && json.data.length && Array.isArray(json.data[0].riwayat)) {
        var flat = [];
        json.data.forEach(function(person) {
          (person.riwayat || []).forEach(function(item) {
            flat.push(Object.assign({
              nip: person.nip,
              nama: person.nama,
              jabatan: person.jabatan,
              divisi: person.divisi
            }, item));
          });
        });
        return flat;
      }
      if (Array.isArray(json)) return json;
      if (Array.isArray(json.data)) return json.data;
      if (Array.isArray(json.records)) return json.records;
      return [];
    }

    function cariNilaiKodePelanggaran(r) {
      var keys = Object.keys(r || {});
      for (var i = 0; i < keys.length; i++) {
        var n = keys[i].toLowerCase().replace(/[^a-z0-9]/g, "");
        if (n.indexOf("kode") === 0 && String(r[keys[i]] == null ? "" : r[keys[i]]).trim()) {
          return String(r[keys[i]]).trim();
        }
      }
      return "";
    }

    function normalisasiBarisPelanggaran(raw) {
      if (!Array.isArray(raw)) return [];
      return raw.map(function(item, idx) {
        var r = item && typeof item === "object" ? item : {};
        var noVal = String(r["NO"] || r["No"] || r["no"] || r["Nomor"] || (idx + 1)).trim();
        var kodeVal = String(r["KODE PELANGGARAN"] || r["Kode Pelanggaran"] || r["kodePelanggaran"] || r["Kode"] || "").trim();
        if (!kodeVal) kodeVal = cariNilaiKodePelanggaran(r);
        var nipVal = String(r["NIP"] || r["nip"] || "").trim();
        var namaVal = String(r["NAMA"] || r["Nama"] || r["nama"] || r["Nama Pegawai"] || r["Nama Lengkap (Sesuai KTP)"] || "").trim();
        var jabVal = String(r["JABATAN"] || r["Jabatan"] || r["jabatan"] || "").trim();
        var divRaw = String(r["DIVISI"] || r["Divisi"] || r["divisi"] || r["Devisi"] || r["devisi"] || "").trim();
        var divNorm = normalisasiNamaDivisi(divRaw, jabVal);
        var divTampil = divNorm || divRaw || "-";
        var tglVal = String(r["TANGGAL PELANGGARAN"] || r["Tanggal Pelanggaran"] || r["tanggal"] || r["Tanggal"] || "").trim();
        var jenisVal = String(r["JENIS PELANGGARAN"] || r["Jenis Pelanggaran"] || r["jenisPelanggaran"] || "").trim();
        var poinRaw = String(r["POIN PELANGGARAN"] || r["Poin Pelanggaran"] || r["poin"] || "0").trim();
        var totalRaw = String(r["TOTAL POIN"] || r["TOTAL POIN "] || r["Total Poin"] || r["totalPoin"] || poinRaw || "0").trim();
        var ketVal = String(r["KETERANGAN"] || r["Keterangan"] || r["keterangan"] || "").trim();
        var statusVal = String(r["STATUS AKTIF/NONAKTIF"] || r["STATUS\nAKTIF/NONAKTIF"] || r["Status"] || r["status"] || "").trim();

        var poinNum = parseAngka(poinRaw);
        var totalNum = parseAngka(totalRaw);

        return {
          "No": noVal,
          "Kode Pelanggaran": kodeVal || "-",
          "NIP": nipVal || "-",
          "Nama": namaVal,
          "Jabatan": jabVal || "-",
          "Devisi": divTampil,
          "Divisi": divTampil,
          "Tanggal Pelanggaran": tglVal || "-",
          "Jenis Pelanggaran": jenisVal || "-",
          "Poin Pelanggaran": poinNum > 0 ? String(poinNum) : "0",
          "Total Poin": totalNum > 0 ? String(totalNum) : (poinNum > 0 ? String(poinNum) : "0"),
          "Keterangan": ketVal || "-",
          "Status": statusVal || "-",
          "_rowOrder": Number(r.rowIndex) || (idx + 1),
          "_timestamp": Number(r.timestamp) || parseTanggalPelanggaranMs(tglVal)
        };
      }).filter(function(row) {
        var n = String(row["Nama"] || "").trim().toLowerCase();
        if (!n || n === "nama" || n === "total" || n === "jumlah") return false;
        var adaKode = row["Kode Pelanggaran"] && row["Kode Pelanggaran"] !== "-";
        var adaJenis = row["Jenis Pelanggaran"] && row["Jenis Pelanggaran"] !== "-";
        var adaPoin = parseAngka(row["Poin Pelanggaran"]) > 0;
        return adaKode || adaJenis || adaPoin;
      });
    }

    function hitungTotalPersonelPerDivisi() {
      var totalDiv = {};
      for (var i = 0; i < dataIndeks.length; i++) {
        var d = dataIndeks[i].div;
        if (d) {
          totalDiv[d] = (totalDiv[d] || 0) + 1;
        }
      }
      return totalDiv;
    }

    function formatPersenPelanggaran(jmlKenaPoin, totalDivisi) {
      if (!totalDivisi || totalDivisi <= 0) return "";
      var pct = (jmlKenaPoin / totalDivisi) * 100;
      var pctTeks = (Math.round(pct * 10) / 10).toLocaleString("id-ID", { maximumFractionDigits: 1 });
      return jmlKenaPoin + "/" + totalDivisi + " (" + pctTeks + "%)";
    }

    function bangunDivisiPelanggaran() {
      var hitung = {};
      var orangPerDiv = {};
      var totalPersonelDiv = hitungTotalPersonelPerDivisi();

      for (var i = 0; i < pelanggaranIndeks.length; i++) {
        var d = pelanggaranIndeks[i].div;
        if (d) {
          hitung[d] = (hitung[d] || 0) + 1;
          if (!orangPerDiv[d]) orangPerDiv[d] = {};
          var kOrang = kunciIdentitasOrang(pelanggaranIndeks[i].raw) || ("row_" + i);
          orangPerDiv[d][kOrang] = true;
        }
      }
      perbaruiBadgeDivisiSidebar("pelanggaran", hitung);
      var listDiv = URUTAN_DIVISI.filter(function(d) { return hitung[d] > 0; });
      Object.keys(hitung).forEach(function(d) {
        if (listDiv.indexOf(d) === -1 && hitung[d] > 0) listDiv.push(d);
      });

      var sel = document.getElementById("filterDivisiPelanggaran");
      var divAktif = sel ? sel.value : "";
      if (sel) {
        sel.innerHTML = '<option value="">Semua Divisi</option>' +
          listDiv.map(function(d) {
            var jmlOrang = orangPerDiv[d] ? Object.keys(orangPerDiv[d]).length : 0;
            var totDiv = totalPersonelDiv[d] || 0;
            var infoPct = totDiv > 0 ? " • " + formatPersenPelanggaran(jmlOrang, totDiv) : "";
            return '<option value="' + escapeHtml(d) + '">' + escapeHtml(d) + ' (' + jmlOrang + ' orang' + infoPct + ')</option>';
          }).join("");
        sel.value = listDiv.indexOf(divAktif) !== -1 ? divAktif : "";
      }

      var wrapKartu = document.getElementById("kartuDivisiPelanggaran");
      if (wrapKartu) wrapKartu.innerHTML = "";
      sinkronSubMenuAktif();
    }

    function pilihDivisiPelanggaran(d) {
      batasPelanggaranTampil = BATAS_PELANGGARAN_AWAL;
      var sel = document.getElementById("filterDivisiPelanggaran");
      if (sel) sel.value = d || "";
      sinkronSubMenuAktif();
      renderTabelPelanggaran();
    }

    function resetFilterPelanggaran() {
      batasPelanggaranTampil = BATAS_PELANGGARAN_AWAL;
      var cari = document.getElementById("cariPelanggaran");
      if (cari) cari.value = "";
      pilihDivisiPelanggaran("");
    }

    function muatLebihBanyakPelanggaran() {
      batasPelanggaranTampil += 50;
      renderTabelPelanggaran();
    }

    function tampilkanSemuaBarisPelanggaran() {
      batasPelanggaranTampil = pelanggaranIndeks.length || semuaPelanggaran.length;
      renderTabelPelanggaran();
    }

    function ringkasKeAwalPelanggaran() {
      batasPelanggaranTampil = BATAS_PELANGGARAN_AWAL;
      renderTabelPelanggaran();
    }

    function perbaruiTampilanTema() {
      var jamWIB = new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour12: false });
      var jamInt = parseInt(jamWIB.split(":")[0], 10);
      var pakaiMalam = modeTema === "dark" ? true : (modeTema === "light" ? false : (isNaN(jamInt) ? false : (jamInt >= 18 || jamInt < 6)));
      document.body.classList.toggle("mode-malam", pakaiMalam);

      var labelMode = modeTema === "dark" ? "Mode Gelap" : (modeTema === "light" ? "Mode Terang" : "Mode Otomatis");
      var infoJam = "WIB: " + jamWIB + " • " + labelMode;
      ["infoWaktuWIBPersonel", "infoWaktuWIBPelanggaran", "infoWaktuWIBRekap", "infoWaktuWIBHelpdesk", "infoWaktuWIBGudang", "infoWaktuWIBBukuSaku", "infoWaktuWIBSuratIzinVendor", "infoWaktuWIBBmn"].forEach(function(id) {
        var el = document.getElementById(id);
        if (el) el.textContent = infoJam;
      });

      var labelTombol = modeTema === "dark" ? "Tema: Gelap" : (modeTema === "light" ? "Tema: Terang" : "Tema: Otomatis WIB");
      ["btnTemaPersonel", "btnTemaPelanggaran", "btnTemaRekap", "btnTemaHelpdesk", "btnTemaGudang", "btnTemaBukuSaku", "btnTemaSuratIzinVendor", "btnTemaBmn"].forEach(function(id) {
        var b = document.getElementById(id);
        if (b) b.textContent = labelTombol;
      });
    }

    function gantiModeTema() {
      modeTema = modeTema === "auto" ? "dark" : (modeTema === "dark" ? "light" : "auto");
      try { localStorage.setItem("modeTemaKpdjp", modeTema); } catch (e) {}
      perbaruiTampilanTema();
    }

    function aturDropdownSidebar(idList, idBtn, buka) {
      var listEl = document.getElementById(idList);
      var btnEl = document.getElementById(idBtn);
      if (listEl) listEl.classList.toggle("terbuka", buka);
      if (btnEl) btnEl.classList.toggle("terbuka", buka);
    }

    function sinkronSubMenuAktif() {
      var divPers = (document.getElementById("filterDivisi") && document.getElementById("filterDivisi").value) || "";
      var divRek = (document.getElementById("filterDivisiRekap") && document.getElementById("filterDivisiRekap").value) || "";
      var divPel = (document.getElementById("filterDivisiPelanggaran") && document.getElementById("filterDivisiPelanggaran").value) || "";

      document.querySelectorAll(".sub-menu-btn").forEach(function(btn) {
        var sub = btn.getAttribute("data-sub") || "";
        var aktif = false;
        if (sub.indexOf("personel:") === 0) {
          aktif = halamanAktif === "personel" && divPers === sub.slice("personel:".length);
        } else if (sub.indexOf("rekap:") === 0) {
          aktif = halamanAktif === "rekap" && divRek === sub.slice("rekap:".length);
        } else if (sub.indexOf("pelanggaran:") === 0) {
          aktif = halamanAktif === "pelanggaran" && divPel === sub.slice("pelanggaran:".length);
        } else if (sub.indexOf("gudang:") === 0) {
          var targetGudang = sub.slice("gudang:".length);
          aktif = halamanAktif === "gudang" && bagianGudangAktif === targetGudang;
        }
        btn.classList.toggle("aktif", aktif);
      });
    }

    function bukaPortalBmn() {
      window.open("https://penguasa-gudang.up.railway.app/#sheet2", "_blank", "noopener,noreferrer");
    }

    function klikMenuUtama(hal) {
      if (hal === "bmn") {
        bukaPortalBmn();
        return;
      }

      var petaDd = {
        personel: ["ddPersonel", "btnMenuDataPersonel"],
        rekap: ["ddRekap", "btnMenuRekapAbsensi"],
        pelanggaran: ["ddPelanggaran", "btnMenuPoinPelanggaran"],
        gudang: ["ddGudang", "btnMenuGudang"]
      };

      if (halamanAktif === hal && petaDd[hal]) {
        var listEl = document.getElementById(petaDd[hal][0]);
        var sedangBuka = listEl && listEl.classList.contains("terbuka");
        aturDropdownSidebar(petaDd[hal][0], petaDd[hal][1], !sedangBuka);
        return;
      }

      if (hal === "personel") {
        var selP = document.getElementById("filterDivisi");
        if (selP && selP.value) {
          selP.value = "";
          batasTampil = BATAS_AWAL;
          tampil();
        }
      } else if (hal === "rekap") {
        var selR = document.getElementById("filterDivisiRekap");
        if (selR && selR.value) {
          selR.value = "";
          batasRekapTampil = BATAS_REKAP_AWAL;
          if (semuaRekap.length) tampilRekap();
        }
      } else if (hal === "pelanggaran") {
        var selPel = document.getElementById("filterDivisiPelanggaran");
        if (selPel && selPel.value) {
          selPel.value = "";
          batasPelanggaranTampil = BATAS_PELANGGARAN_AWAL;
          if (semuaPelanggaran.length) renderTabelPelanggaran();
        }
      } else if (hal === "gudang") {
        bagianGudangAktif = "";
        var selG = document.getElementById("filterBagianGudang");
        if (selG) selG.value = "";
        renderTabelGudang();
      }

      Object.keys(petaDd).forEach(function(k) {
        aturDropdownSidebar(petaDd[k][0], petaDd[k][1], k === hal);
      });

      pindahHalaman(hal);
    }

    function pilihSubMenuDivisi(hal, divisi) {
      Object.keys({ personel: 1, rekap: 1, pelanggaran: 1, gudang: 1 }).forEach(function(k) {
        var mapK = {
          personel: ["ddPersonel", "btnMenuDataPersonel"],
          rekap: ["ddRekap", "btnMenuRekapAbsensi"],
          pelanggaran: ["ddPelanggaran", "btnMenuPoinPelanggaran"],
          gudang: ["ddGudang", "btnMenuGudang"]
        };
        aturDropdownSidebar(mapK[k][0], mapK[k][1], k === hal);
      });
      pindahHalaman(hal);

      if (hal === "personel") {
        pilihDivisi(divisi);
      } else if (hal === "rekap") {
        if (!semuaRekap.length) {
          document.getElementById("filterDivisiRekap").value = divisi;
          muatRekap(false).then(function() { pilihDivisiRekap(divisi); });
        } else {
          pilihDivisiRekap(divisi);
        }
      } else if (hal === "pelanggaran") {
        if (!semuaPelanggaran.length) {
          document.getElementById("filterDivisiPelanggaran").value = divisi;
          muatPelanggaran(false).then(function() { pilihDivisiPelanggaran(divisi); });
        } else {
          pilihDivisiPelanggaran(divisi);
        }
      }
    }

    function pilihBagianGudang(bagian) {
      bagianGudangAktif = bagian || "";
      var sel = document.getElementById("filterBagianGudang");
      if (sel) sel.value = bagianGudangAktif;
      sinkronSubMenuAktif();
      renderTabelGudang();
    }

    function pilihSubMenuGudang(bagian) {
      aturDropdownSidebar("ddGudang", "btnMenuGudang", true);
      pindahHalaman("gudang");
      pilihBagianGudang(bagian);
    }

    var SS_GUDANG = {
      Engineering: "15EyaoHQWJcjXElJlaEzYuOtlqBesdfIdKpwyPo6FqBA",
      Housekeeping: "17S_GLhTzXaEJ8pWnzDqY2ukp0KdWuG6B-4PjAMNRFEo" // ID spreadsheet Database Gudang Housekeeping
    };
    var STORE_GUDANG = {
      Engineering:  { master: null, keluar: null, masuk: null },
      Housekeeping: { master: null, keluar: null, masuk: null }
    };
    var bagianEngAktif = "Engineering";
    var SS_ENG_ID = SS_GUDANG.Engineering;
    /* Alihkan semua fungsi tab (muat, render, form) ke Engineering atau Housekeeping */
    function pakaiBagianEng(bag) {
      bagianEngAktif = bag === "Housekeeping" ? "Housekeeping" : "Engineering";
      SS_ENG_ID = SS_GUDANG[bagianEngAktif];
      dataEng = STORE_GUDANG[bagianEngAktif];
    }
    var TAB_ENG = {
      master: ["Daftar_Barang", "Daftar Barang", "Master_Barang", "Master Barang", "Stok_Engineering"],
      keluar: ["Barang_Keluar", "Barang Keluar", "Keluar"],
      masuk:  ["Barang_Masuk", "Barang Masuk", "Masuk"]
    };
    var CEK_HEADER_ENG = {
      master: ["stok saat", "stok", "sisa stok", "jumlah stok", "kode"],
      keluar: ["jumlah keluar", "keluar", "qty keluar", "qty", "jumlah"],
      masuk:  ["jumlah masuk", "masuk", "qty masuk", "qty", "jumlah"]
    };
    var dataEng = STORE_GUDANG.Engineering;
    var tabEngAktif = "master";
    var sedangMuatEng = false;

    async function ambilTabEng(nama, ssId) {
      if (!ssId || String(ssId).indexOf("ISI_") === 0) {
        var e0 = new Error("ID spreadsheet gudang belum diisi (SS_GUDANG di index.html).");
        e0.akses = true;
        throw e0;
      }
      var url = "https://docs.google.com/spreadsheets/d/" + ssId +
        "/gviz/tq?tqx=out:csv&sheet=" + encodeURIComponent(nama) + "&t=" + Date.now();
      var r;
      try {
        r = await fetch(url, { redirect: "follow" });
      } catch (err) {
        var e1 = new Error("Koneksi/CORS gagal untuk tab '" + nama + "' (" + (err && err.message ? err.message : err) + ")");
        e1.akses = true;
        throw e1;
      }
      if (!r.ok) throw new Error("HTTP " + r.status + " untuk tab '" + nama + "'");
      var csv = await r.text();
      var cek = (csv || "").trim().toLowerCase();
      if (!cek || cek.indexOf("<!doctype") === 0 || cek.indexOf("<html") === 0) {
        var e2 = new Error("Spreadsheet belum publik (Share: Anyone with the link - Viewer)");
        e2.akses = true;
        throw e2;
      }
      var m = parseCsvBaris(csv).filter(function (b) {
        return Array.isArray(b) && b.some(function (c) { return String(c || "").trim() !== ""; });
      });
      if (!m.length) return { head: [], rows: [], nama: nama };
      return { head: m[0], rows: m.slice(1), nama: nama };
    }

    function headerCocokEng(headArr, kunciTab) {
      var h = (headArr || []).join(" ").toLowerCase().trim();
      if (!h) return false;
      var kandidat = CEK_HEADER_ENG[kunciTab] || [];
      for (var i = 0; i < kandidat.length; i++) {
        if (h.indexOf(kandidat[i]) !== -1) return true;
      }
      return false;
    }

    async function ambilTabEngCoba(k, ssId) {
      var daftar = TAB_ENG[k] || [];
      var errAkhir = null;
      var fallbackKosong = null;

      for (var i = 0; i < daftar.length; i++) {
        try {
          var d = await ambilTabEng(daftar[i], ssId);
          if (!d.head.length) {
            if (!fallbackKosong) fallbackKosong = d;
            continue;
          }
          if (headerCocokEng(d.head, k)) {
            return d;
          }
          if (!fallbackKosong) fallbackKosong = d;
          errAkhir = new Error("Tab '" + daftar[i] + "' tidak memiliki kolom sesuai. Header: " + d.head.slice(0, 5).join(", "));
        } catch (e) {
          errAkhir = e;
          if (e && e.akses) break;
        }
      }

      if (fallbackKosong && fallbackKosong.head && fallbackKosong.head.length) {
        return fallbackKosong;
      }
      throw errAkhir || new Error("Tab tidak ditemukan");
    }

    async function muatEng(paksa) {
      if (sedangMuatEng) return;
      sedangMuatEng = true;
      var store = dataEng, ssMuat = SS_ENG_ID;
      var btnRef = document.getElementById("tabEng_refresh");
      if (btnRef) { btnRef.disabled = true; btnRef.textContent = "Memuat..."; }
      var elInfo = document.getElementById("infoEng");
      if (elInfo) elInfo.textContent = "— Memuat data...";

      var kunci = ["master", "keluar", "masuk"];
      await Promise.all(kunci.map(async function (k) {
        if (!paksa && store[k] && !store[k].err) return;
        try {
          store[k] = await ambilTabEngCoba(k, ssMuat);
        } catch (e) {
          store[k] = {
            head: ["No", "Keterangan"],
            rows: [],
            nama: (TAB_ENG[k] && TAB_ENG[k][0]) || k,
            err: String((e && e.message) || e)
          };
        }
      }));

      sedangMuatEng = false;
      if (btnRef) { btnRef.disabled = false; btnRef.textContent = "Refresh"; }
      renderEng();
    }

    /* ----- Tambah / Edit / Hapus data Gudang Engineering (hanya Management Office) ----- */
    var ENG_KUNCI = { master: "kodebarang", keluar: "idtransaksi", masuk: "idtransaksi" };
    function engBolehUbah() { return ambilRoleLogin() === NAMA_MANAJEMEN; }
    function engNormH(h) { return String(h == null ? "" : h).toLowerCase().replace(/[^a-z0-9]/g, ""); }
    function engDatalist(id, arr) {
      var el = document.getElementById(id);
      if (!el) { el = document.createElement("datalist"); el.id = id; document.body.appendChild(el); }
      el.innerHTML = (arr || []).map(function (v) { return "<option value=\"" + escapeHtml(v) + "\">"; }).join("");
    }
    function engPad(n) { return String(n).padStart(2, "0"); }
    /* "26/11/2026 7:00:00" -> "2026-11-26T07:00" (untuk input datetime-local) */
    function engTglInput(v) {
      var m = String(v || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\D+(\d{1,2}):(\d{2}))?/);
      if (m) return m[3] + "-" + engPad(m[2]) + "-" + engPad(m[1]) + "T" + engPad(m[4] || 0) + ":" + (m[5] || "00");
      return /^\d{4}-\d{2}-\d{2}T/.test(String(v || "")) ? String(v) : "";
    }
    /* "2026-11-26T07:00" -> "26/11/2026 07:00:00" */
    function engInputTgl(v) {
      var m = String(v || "").match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
      return m ? m[3] + "/" + m[2] + "/" + m[1] + " " + (m[4] || "00") + ":" + (m[5] || "00") + ":00" : String(v || "");
    }
    function engUnik(idx) {
      var rows = (dataEng.master && dataEng.master.rows) || [], set = {};
      rows.forEach(function (r) { var v = String(r[idx] || "").trim(); if (v) set[v] = 1; });
      return Object.keys(set).sort();
    }
    function engSekarangLokal() {
      var x = new Date();
      return x.getFullYear() + "-" + engPad(x.getMonth() + 1) + "-" + engPad(x.getDate()) + "T" + engPad(x.getHours()) + ":" + engPad(x.getMinutes());
    }

    function engBukaForm(kunciEdit) {
      if (!tulisSiap()) return;
      if (!engBolehUbah()) { alert("Hanya akun Management Office yang dapat mengubah data."); return; }
      var t = tabEngAktif, d = dataEng[t];
      if (!d || d.err || !(d.head || []).length) { alert("Data belum termuat. Klik Refresh lalu coba lagi."); return; }
      var head = d.head, hn = head.map(engNormH), ki = hn.indexOf(ENG_KUNCI[t]);
      if (ki === -1) { alert("Kolom " + (t === "master" ? "Kode Barang" : "ID Transaksi") + " tidak ditemukan di sheet."); return; }
      var edit = !!kunciEdit;
      var awal = {};
      if (edit) {
        var row = (d.rows || []).find(function (r) { return String(r[ki] == null ? "" : r[ki]).trim() === kunciEdit; });
        if (!row) { alert("Data tidak ditemukan. Klik Refresh lalu coba lagi."); return; }
        head.forEach(function (h, i) { awal[h] = row[i] == null ? "" : String(row[i]).trim(); });
      }

      var mh = (dataEng.master && dataEng.master.head) || [], mn = mh.map(engNormH);
      var iKode = mn.indexOf("kodebarang"), iNama = mn.indexOf("namabarang"), iKat = mn.indexOf("kategori"), iSat = mn.indexOf("satuan");
      if (iKode !== -1) engDatalist("dlEngKode", engUnik(iKode));
      if (iKat !== -1) engDatalist("dlEngKat", engUnik(iKat));
      if (iSat !== -1) engDatalist("dlEngSat", engUnik(iSat));

      var fields = [];
      head.forEach(function (h, i) {
        if (!String(h || "").trim()) return;
        var n = hn[i], f = { k: h, label: String(h).trim() };
        if (i === ki) {
          if (edit) f.readonly = true;
          else if (t === "master") f.wajib = true;
          else f.label += " (kosongkan = otomatis)";
        }
        if (t === "master" && n === "namabarang") f.wajib = true;
        if (n.indexOf("tanggal") === 0) {
          f.tipe = "datetime-local";
          awal[h] = edit ? engTglInput(awal[h]) : engSekarangLokal();
        }
        if (/^(jumlah|stok)/.test(n)) { f.tipe = "number"; f.step = "any"; if (t !== "master" && n.indexOf("jumlah") === 0) f.wajib = true; }
        if (n === "kategori") f.list = "dlEngKat";
        if (n === "satuan" || n === "satua") f.list = "dlEngSat";
        if (t !== "master" && n === "kodebarang") {
          f.wajib = true; f.list = "dlEngKode";
          f.onInput = function (v) {
            var m = (dataEng.master.rows || []).find(function (r) { return String(r[iKode] || "").trim() === v.trim(); });
            if (!m) return;
            head.forEach(function (hh, j) {
              var nn = hn[j];
              if (nn === "namabarang" && iNama !== -1) setNilaiForm(hh, m[iNama]);
              if (nn === "kategori" && iKat !== -1) setNilaiForm(hh, m[iKat]);
              if ((nn === "satuan" || nn === "satua") && iSat !== -1) setNilaiForm(hh, m[iSat]);
            });
          };
        }
        fields.push(f);
      });

      var judul = (edit ? "Edit " : "Tambah ") + (t === "master" ? "Barang" : (t === "keluar" ? "Barang Keluar" : "Barang Masuk"));
      bukaForm(judul, fields, awal, async function (nilai) {
        var data = {};
        fields.forEach(function (f) {
          var v = nilai[f.k] == null ? "" : String(nilai[f.k]);
          var lama = awal[f.k] == null || awal[f.k] === "-" ? "" : String(awal[f.k]).trim();
          if (edit) { if (v !== lama) data[f.k] = f.tipe === "datetime-local" ? engInputTgl(v) : v; }
          else if (v !== "") data[f.k] = f.tipe === "datetime-local" ? engInputTgl(v) : v;
        });
        if (edit && !Object.keys(data).length) throw new Error("Tidak ada perubahan.");
        await kirimTulis({ action: "gudang_ubah", bagian: bagianEngAktif, mode: edit ? "edit" : "tambah", tab: t, kunci: kunciEdit || "", data: data });
        setTimeout(function () { muatEng(true); }, 800);
      });
    }

    async function engHapus(kunci) {
      if (!tulisSiap() || !engBolehUbah() || !kunci) return;
      var t = tabEngAktif;
      var peringatan = t === "master" ? "\n\nRiwayat Barang Masuk/Keluar untuk kode ini tidak ikut terhapus." : "";
      if (!confirm("Hapus " + (t === "master" ? "barang " : "transaksi ") + kunci + "?\n\nBaris akan dihapus dari spreadsheet dan tidak dapat dibatalkan." + peringatan)) return;
      try {
        await kirimTulis({ action: "gudang_ubah", bagian: bagianEngAktif, mode: "hapus", tab: t, kunci: kunci });
        setTimeout(function () { muatEng(true); }, 800);
      } catch (e) {
        alert("Gagal menghapus: " + ((e && e.message) || e));
      }
    }

    function pilihTabEng(t) {
      tabEngAktif = t;
      ["master", "keluar", "masuk"].forEach(function (k) {
        var btn = document.getElementById("tabEng_" + k);
        if (btn) btn.classList.toggle("utama", k === t);
      });
      renderEng();
    }

    function renderEng() {
      var elKepala = document.getElementById("kepalaEng");
      var elIsi = document.getElementById("isiEng");
      var elInfo = document.getElementById("infoEng");
      var elBaris = document.getElementById("infoBarisGudang");

      if (!dataEng.master || !dataEng.keluar || !dataEng.masuk) {
        if (elKepala) elKepala.innerHTML = "<th>No</th><th>Status</th>";
        if (elIsi) {
          elIsi.innerHTML = "<tr><td colspan='2' style='text-align:center;padding:18px;color:var(--muted);'>Memuat data Gudang " + bagianEngAktif + "...</td></tr>";
        }
        if (!sedangMuatEng) muatEng(false);
        return;
      }

      document.getElementById("valEngMaster").textContent = (dataEng.master.rows || []).length;
      var bdgEng = document.querySelector("[data-cnt-gudang=\"" + bagianEngAktif + "\"]");
      if (bdgEng) bdgEng.textContent = (dataEng.master.rows || []).length;
      document.getElementById("valEngKeluar").textContent = (dataEng.keluar.rows || []).length;
      document.getElementById("valEngMasuk").textContent = (dataEng.masuk.rows || []).length;

      var mHead = dataEng.master.head || [];
      var mRows = dataEng.master.rows || [];
      var hm = mHead.map(function (h) { return String(h || "").trim().toLowerCase(); });
      var iSt = hm.findIndex(function (h) { return h.indexOf("stok saat") === 0 || h === "stok" || h.indexOf("sisa stok") !== -1; });
      var iMin = hm.findIndex(function (h) { return h.indexOf("stok minimum") === 0 || h.indexOf("min") === 0 || h.indexOf("batas") === 0; });
      var rendah = 0;
      if (iSt !== -1 && iMin !== -1) {
        mRows.forEach(function (r) {
          if (String(r[iMin] == null ? "" : r[iMin]).trim() !== "" && parseAngka(r[iSt]) <= parseAngka(r[iMin])) rendah++;
        });
      }
      document.getElementById("valEngRendah").textContent = rendah;

      var d = dataEng[tabEngAktif] || { head: [], rows: [], nama: tabEngAktif };
      var dHead = Array.isArray(d.head) && d.head.length ? d.head : ["No", "Data"];
      var dRows = Array.isArray(d.rows) ? d.rows : [];
      var kata = ((document.getElementById("cariGudang") && document.getElementById("cariGudang").value) || "").toLowerCase().trim();

      var idx = [];
      dHead.forEach(function (h, i) {
        if (String(h || "").trim() !== "") idx.push(i);
      });
      if (!idx.length) idx = [0];

      var rows = dRows.filter(function (r) {
        if (!kata) return true;
        return (Array.isArray(r) ? r.join(" ") : String(r || "")).toLowerCase().indexOf(kata) !== -1;
      });
      if (tabEngAktif !== "master") rows = rows.slice().reverse();

      if (elKepala) {
        elKepala.innerHTML = "<th>No</th>" +
          idx.map(function (i) { return "<th>" + escapeHtml(dHead[i] || ("Kolom " + (i + 1))) + "</th>"; }).join("") +
          (engBolehUbah() ? "<th>Aksi</th>" : "");
      }

      var engUbah = engBolehUbah();
      var engKi = dHead.map(engNormH).indexOf(ENG_KUNCI[tabEngAktif]);
      var btnTambah = document.getElementById("btnEngTambah");
      if (btnTambah) {
        btnTambah.style.display = engUbah ? "" : "none";
        btnTambah.textContent = tabEngAktif === "master" ? "+ Tambah Barang" : "+ Tambah Transaksi";
      }
      if (elIsi) {
        elIsi.innerHTML = rows.length
          ? rows.map(function (r, n) {
              var rowArr = Array.isArray(r) ? r : [r];
              var kunciBaris = engKi !== -1 && rowArr[engKi] != null ? String(rowArr[engKi]).trim() : "";
              var stokRendah = tabEngAktif === "master" && iSt !== -1 && iMin !== -1 &&
                String(rowArr[iMin] == null ? "" : rowArr[iMin]).trim() !== "" &&
                parseAngka(rowArr[iSt]) <= parseAngka(rowArr[iMin]);
              return '<tr class="data-row"><td>' + (n + 1) + "</td>" + idx.map(function (i) {
                var v = rowArr[i] != null ? String(rowArr[i]).trim() : "";
                var gaya = (stokRendah && i === iSt) ? " style='color:#b91c1c;font-weight:700;'" : "";
                return "<td><span class='cell-nowrap'" + gaya + " title='" + escapeHtml(v) + "'>" + escapeHtml(v || "-") + "</span></td>";
              }).join("") + (engUbah
                ? "<td style='white-space:nowrap;'>" + (kunciBaris
                  ? "<button class='btn-mini' data-k=\"" + escapeHtml(kunciBaris) + "\" onclick='engBukaForm(this.dataset.k)'>Edit</button> " +
                    "<button class='btn-mini' style='color:#b91c1c;' data-k=\"" + escapeHtml(kunciBaris) + "\" onclick='engHapus(this.dataset.k)'>Hapus</button>"
                  : "-") + "</td>"
                : "") + "</tr>";
            }).join("")
          : "<tr><td colspan='" + (idx.length + 1 + (engUbah ? 1 : 0)) + "' style='text-align:center;padding:18px;color:var(--muted);'>" +
            (d.err ? "Gagal memuat: " + escapeHtml(d.err) : "Belum ada data pada tab " + escapeHtml(d.nama || tabEngAktif) + ".") +
            "</td></tr>";
      }

      if (elInfo) {
        elInfo.textContent = d.err
          ? "— gagal memuat (" + (d.nama || tabEngAktif) + ")"
          : "— " + rows.length + " baris • " + (d.nama || tabEngAktif);
      }
      if (elBaris) {
        elBaris.textContent = "Baris tampil: " + rows.length + " dari " + dRows.length;
      }
    }

    /* Jumlah barang Engineering & Housekeeping untuk lencana menu: hanya tab master, tanpa menunggu halaman Gudang dibuka */
    var CACHE_JML_GUDANG_KEY = "cacheJumlahGudangKpdjp_v1";
    var sedangMuatJmlGudang = false;
    var terakhirMuatJmlGudang = 0;

    function isiLencanaGudang(bag, n) {
      var el = document.querySelector("[data-cnt-gudang=\"" + bag + "\"]");
      if (el) el.textContent = n;
    }

    function terapkanCacheJumlahGudang() {
      try {
        var c = JSON.parse(localStorage.getItem(CACHE_JML_GUDANG_KEY) || "null");
        if (c) Object.keys(SS_GUDANG).forEach(function(b) { if (c[b] != null) isiLencanaGudang(b, c[b]); });
      } catch (e) {}
    }

    async function muatJumlahGudang(paksa) {
      if (sedangMuatJmlGudang || divisiRoleAktif() || localStorage.getItem(KEY_LOGIN) !== "ya") return;
      if (!paksa && Date.now() - terakhirMuatJmlGudang < 60000) return;
      sedangMuatJmlGudang = true;
      try {
        var hasil = {};
        await Promise.all(Object.keys(SS_GUDANG).map(async function(b) {
          try {
            var d = await ambilTabEngCoba("master", SS_GUDANG[b]);
            STORE_GUDANG[b].master = d;
            hasil[b] = (d.rows || []).length;
            isiLencanaGudang(b, hasil[b]);
          } catch (e) {}
        }));
        terakhirMuatJmlGudang = Date.now();
        if (Object.keys(hasil).length) {
          try {
            var lama = JSON.parse(localStorage.getItem(CACHE_JML_GUDANG_KEY) || "{}");
            localStorage.setItem(CACHE_JML_GUDANG_KEY, JSON.stringify(Object.assign(lama, hasil)));
          } catch (e) {}
        }
        if (halamanAktif === "gudang" && !sedangMuatEng && dataEng.keluar && dataEng.masuk) renderEng();
      } finally {
        sedangMuatJmlGudang = false;
      }
    }

    function renderTabelGudang() {
      var bag = bagianGudangAktif || (document.getElementById("filterBagianGudang") ? document.getElementById("filterBagianGudang").value : "");
      pakaiBagianEng(bag);
      document.getElementById("judulHeroGudang").textContent = "GUDANG BM KPDJP • " + bagianEngAktif.toUpperCase();
      renderEng();
    }

    const SIK_GAS_URL = "https://script.google.com/macros/s/AKfycbyHXGt16GJVhJI2Iy5s8tNRKswBKL-6dfstaDl_uYoryGJIL6KxDFO3uJuwnwX3GrsR/exec";
    const CACHE_SIK_KEY = "cacheSikVendorKpdjp2026_v2";
    const DURASI_CACHE_SIK_MS = 15 * 60 * 1000;
    let sikRecords = [];
    let sikNextKode = "";
    let sikFormattedNomor = "";
    let sikActiveStatus = "ALL";
    const SIK_BULAN_MAP = {
      januari: 0, jan: 0, februari: 1, feb: 1, maret: 2, mar: 2,
      april: 3, apr: 3, mei: 4, may: 4, juni: 5, jun: 5, juli: 6, jul: 6,
      agustus: 7, agu: 7, agt: 7, aug: 7, september: 8, sep: 8,
      oktober: 9, okt: 9, oct: 9, november: 10, nov: 10, desember: 11, des: 11, dec: 11
    };

    function sikExtractUrut(rawNomor) {
      const text = String(rawNomor || "").trim();
      if (!text) return null;
      const mSi = text.match(/SI-(\d+)/i);
      if (mSi) return parseInt(mSi[1], 10);
      const mNum = text.match(/(\d+)/);
      return mNum ? parseInt(mNum[1], 10) : null;
    }

    function sikFormatNomor(rawNomor) {
      const year = new Date().getFullYear();
      const text = String(rawNomor || "").trim();
      if (/^SI-/i.test(text)) return text.replace(/\/\d{4}$/, "/" + year);
      const num = sikExtractUrut(text);
      return "SI-" + (num !== null ? num : 1) + "/PJ.0155/" + year;
    }

    function sikHitungKelanjutan(records) {
      const year = new Date().getFullYear();
      const nums = (records || [])
        .map(function(r) { return sikExtractUrut(r.nomor); })
        .filter(function(n) { return typeof n === "number" && !Number.isNaN(n); });
      return nums.length ? ("SI-" + (Math.max.apply(null, nums) + 1) + "/PJ.0155/" + year) : ("SI-1/PJ.0155/" + year);
    }

    function sikParseDate(str) {
      if (!str) return null;
      const clean = String(str).trim().replace(/^[a-zA-Z]+,\s*/, "");
      const dmy = clean.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
      if (dmy) return new Date(parseInt(dmy[3], 10), parseInt(dmy[2], 10) - 1, parseInt(dmy[1], 10), 23, 59, 59);
      const ymd = clean.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
      if (ymd) return new Date(parseInt(ymd[1], 10), parseInt(ymd[2], 10) - 1, parseInt(ymd[3], 10), 23, 59, 59);
      const tm = clean.match(/^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})$/);
      if (tm && SIK_BULAN_MAP[tm[2].toLowerCase()] !== undefined) {
        return new Date(parseInt(tm[3], 10), SIK_BULAN_MAP[tm[2].toLowerCase()], parseInt(tm[1], 10), 23, 59, 59);
      }
      return null;
    }

    // Pembaca tanggal khusus penentuan status: mengenali lebih banyak format dari Google Sheet
    function sikTanggalStatus(str) {
      const teks = String(str == null ? "" : str).trim();
      if (!teks) return null;
      const buat = function(y, m, d) {
        y = Number(y); m = Number(m); d = Number(d);
        if (y < 100) y += 2000;
        const t = new Date(y, m, d, 23, 59, 59);
        return (t.getMonth() === m && t.getDate() === d) ? t : null;
      };
      // Format ISO dengan jam (kiriman Apps Script), mis. 2026-01-04T17:00:00.000Z
      if (/^\d{4}-\d{2}-\d{2}T/.test(teks) || /GMT/.test(teks)) {
        const t = new Date(teks);
        return isNaN(t) ? null : buat(t.getFullYear(), t.getMonth(), t.getDate());
      }
      // Angka serial tanggal spreadsheet, mis. 46027
      if (/^\d{5}$/.test(teks)) {
        const t = new Date(Date.UTC(1899, 11, 30) + Number(teks) * 86400000);
        return buat(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
      }
      // Jika berupa rentang, yang dipakai adalah tanggal paling akhir (di ujung teks)
      let m = teks.match(/(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?:\s+[\d:.]+)?$/);
      if (m) return buat(m[1], m[2] - 1, m[3]);
      m = teks.match(/(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{4}|\d{2})(?:\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?)?$/);
      if (m) {
        let hari = Number(m[1]), bulan = Number(m[2]);
        if (bulan > 12 && hari <= 12) { const tukar = hari; hari = bulan; bulan = tukar; }
        return buat(m[3], bulan - 1, hari);
      }
      // Nama bulan, mis. 5 Januari 2026, 5-Jan-26, Senin 5 Pebruari 2026
      m = teks.match(/(\d{1,2})[\s\-\/]*([a-zA-Z]+)\.?[\s\-\/]*(\d{4}|\d{2})$/);
      if (m) {
        const nama = m[2].toLowerCase().replace("pebruari", "februari").replace("nopember", "november");
        const bulan = SIK_BULAN_MAP[nama] !== undefined ? SIK_BULAN_MAP[nama] : SIK_BULAN_MAP[nama.slice(0, 3)];
        if (bulan !== undefined) return buat(m[3], bulan, m[1]);
      }
      return null;
    }

    function sikGetStatus(row) {
      const endDate = sikTanggalStatus(row.tanggalSd) || sikTanggalStatus(row.tanggal);
      if (!endDate) return "AKTIF";
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      return endDate < todayStart ? "NONAKTIF" : "AKTIF";
    }

    function toggleSikForm() {
      const sec = document.getElementById("sikFormSection");
      const btn = document.getElementById("toggleSikFormBtn");
      const hidden = sec.style.display === "none";
      sec.style.display = hidden ? "block" : "none";
      if (btn) btn.textContent = hidden ? "Tutup Form ✕" : "+ Input Data SIK";
      if (hidden) {
        document.getElementById("sikKode").value = sikNextKode;
        document.getElementById("sikNomor").value = sikFormattedNomor;
      }
    }

    function resetSikFormKeepNumbers() {
      document.getElementById("sikForm").reset();
      document.getElementById("sikKode").value = sikNextKode;
      document.getElementById("sikNomor").value = sikFormattedNomor;
      document.getElementById("sikWaktuMulai").value = "08:00";
      document.getElementById("sikWaktuSelesai").value = "Selesai";
    }

    function showSikAlert(msg, ok) {
      const box = document.getElementById("sikAlertBox");
      if (!box) return;
      box.textContent = msg;
      box.style.display = "block";
      box.style.background = ok ? "#dcfce7" : "#fee2e2";
      box.style.color = ok ? "#15803d" : "#b91c1c";
      box.style.border = ok ? "1px solid #86efac" : "1px solid #fca5a5";
      setTimeout(function() { box.style.display = "none"; }, 5000);
    }

    function selectSikStatusFilter(st) {
      sikActiveStatus = st;
      ["ALL", "AKTIF", "NONAKTIF"].forEach(function(k) {
        const chip = document.getElementById("sikChip" + (k === "ALL" ? "All" : (k === "AKTIF" ? "Aktif" : "Nonaktif")));
        if (chip) chip.classList.toggle("aktif", k === st);
      });
      applySikFilters();
    }

    /* ===== CETAK SIK: PENGATURAN (silakan sesuaikan) ===== */
    // Password cetak disimpan dalam bentuk hash SHA-256 (bukan teks asli).
    // Password bawaan: BM-KPDJP@2026  -> ganti hash di bawah untuk password baru (cara membuat hash ada di catatan).
    const SIK_PASSWORD_HASH = "2f9110f353ea03c97c437cb801befead15df970f465046e759a4b92193eca45f";
    // File gambar diletakkan di folder yang sama dengan index.html pada GitHub.
    const SIK_IMG_LOGO = "logo-djp.png";
    const SIK_IMG_TTD = "ttd.png";
    const SIK_IMG_STEMPEL = "stempel.png";
    const SIK_PEJABAT = {
      kota: "Jakarta",
      jabatan: "Kasubbag Urusan Dalam",
      nama: "Yulianto",
      nip: "NIP. 19720703 199201 1 001"
    };
    const SIK_KODE_ARSIP = "Kp. : PJ.015/PJ.0155";
    const SIK_BATAS_SALAH_PW = 5;
    const SIK_KUNCI_DETIK = 60;
    var sikcSalahPw = 0;
    var sikcKunciSampai = 0;
    var sikcTerpilih = {};

    function sikcHashTeks(teks) {
      if (!window.crypto || !window.crypto.subtle) return Promise.reject(new Error("no-subtle"));
      var data = new TextEncoder().encode(teks);
      return window.crypto.subtle.digest("SHA-256", data).then(function(buf) {
        return Array.from(new Uint8Array(buf)).map(function(b) { return b.toString(16).padStart(2, "0"); }).join("");
      });
    }

    // Urutkan: nomor SIK terbesar (input terakhir di Google Sheet) tampil paling atas, apa pun urutan dari server.
    function sikUrutkanTerbaru(arr) {
      return arr.map(function(r, i) { return { r: r, i: i, n: sikExtractUrut(r.nomor) }; })
        .sort(function(a, b) {
          var an = (a.n === null ? -1 : a.n), bn = (b.n === null ? -1 : b.n);
          if (an !== bn) return bn - an;
          return b.i - a.i;
        })
        .map(function(x) { return x.r; });
    }

    /* ===== LINK / QR FORMULIR VENDOR (sisi admin) ===== */
    // Kosongkan agar link otomatis mengikuti alamat web saat ini. Isi jika ingin link tetap, mis. "https://alamat-web-anda.vercel.app/?form=vendor-sik"
    const VENDOR_SIK_URL_TETAP = "";

    function sikLinkVendor() {
      if (VENDOR_SIK_URL_TETAP) return VENDOR_SIK_URL_TETAP;
      return location.href.split("#")[0].split("?")[0] + "?form=vendor-sik";
    }

    function sikGambarQr(teks, canvas, ukuranPx) {
      var qr = qrcode(0, "M");
      qr.addData(teks);
      qr.make();
      var n = qr.getModuleCount(), tepi = 4, total = n + tepi * 2;
      var sc = Math.max(2, Math.floor(ukuranPx / total));
      canvas.width = total * sc;
      canvas.height = total * sc;
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#000000";
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (qr.isDark(r, c)) ctx.fillRect((c + tepi) * sc, (r + tepi) * sc, sc, sc);
        }
      }
    }

    function bukaQrVendorSik() {
      var link = sikLinkVendor();
      document.getElementById("qrVendorLink").value = link;
      document.getElementById("qrVendorStatus").textContent = "";
      try {
        sikGambarQr(link, document.getElementById("qrVendorCanvas"), 300);
      } catch (e) {
        document.getElementById("qrVendorStatus").textContent = "Gagal membuat QR. Gunakan link di atas.";
      }
      document.getElementById("modalQrVendor").classList.add("aktif");
    }

    function tutupQrVendorSik() {
      document.getElementById("modalQrVendor").classList.remove("aktif");
    }

    function salinLinkVendorSik() {
      var inp = document.getElementById("qrVendorLink");
      var st = document.getElementById("qrVendorStatus");
      var ok = function() { st.textContent = "Link disalin."; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(inp.value).then(ok).catch(function() { inp.select(); document.execCommand("copy"); ok(); });
      } else {
        inp.select();
        try { document.execCommand("copy"); ok(); } catch (e) { st.textContent = "Salin manual dari kotak di atas."; }
      }
    }

    function unduhQrVendorSik() {
      var cv = document.createElement("canvas");
      sikGambarQr(sikLinkVendor(), cv, 1000);
      var a = document.createElement("a");
      a.href = cv.toDataURL("image/png");
      a.download = "QR-Formulir-SIK-Vendor.png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    function cetakQrVendorSik() {
      var link = sikLinkVendor();
      var cv = document.createElement("canvas");
      sikGambarQr(link, cv, 1000);
      var area = document.getElementById("sikPrintArea");
      area.innerHTML = '<div class="qr-poster">' +
        '<div class="qp1">BUILDING MANAGEMENT KPDJP</div>' +
        '<div class="qp2">FORMULIR PERMOHONAN SURAT IZIN KERJA (SIK)</div>' +
        '<div class="qp3">Scan QR code berikut untuk mengisi data permohonan</div>' +
        '<img src="' + cv.toDataURL("image/png") + '" alt="QR" />' +
        '<div class="qp4">' + escapeHtml(link) + '</div>' +
        '<div class="qp5">Surat izin kerja diproses dan dicetak oleh admin Building Management.</div>' +
      '</div>';
      var judulAsli = document.title;
      var bersihkan = function() {
        area.innerHTML = "";
        document.title = judulAsli;
        window.removeEventListener("afterprint", bersihkan);
      };
      window.addEventListener("afterprint", bersihkan);
      document.title = "QR Formulir SIK Vendor";
      tutupQrVendorSik();
      setTimeout(function() { window.print(); }, 200);
    }

    /* ===== FORMULIR VENDOR (sisi vendor, hanya aktif lewat ?form=vendor-sik) ===== */
    function vsBersih(t, maks) {
      return String(t || "").replace(/[\u0000-\u001f]+/g, " ").replace(/^[=@+\-\s]+/, "").trim().slice(0, maks);
    }

    function vsStatus(pesan, err) {
      var el = document.getElementById("vsStatus");
      el.textContent = pesan || "";
      el.className = "vs-status" + (err ? " err" : "");
    }

    function vsIsiLagi() {
      document.getElementById("vsForm").reset();
      document.getElementById("vsWaktuMulai").value = "08:00";
      document.getElementById("vsWaktuSelesai").value = "Selesai";
      vsStatus("", false);
      document.getElementById("vsSukses").style.display = "none";
      document.getElementById("vsFormCard").style.display = "block";
      document.getElementById("vendorSikRoot").scrollTop = 0;
    }

    async function vsKirim(e) {
      e.preventDefault();
      var btn = document.getElementById("vsBtn");
      if (document.getElementById("vsWebsite").value) return; // jebakan bot
      var terakhir = parseInt(sessionStorage.getItem("vs_sik_terakhir") || "0", 10);
      if (terakhir && Date.now() - terakhir < 20000) { vsStatus("Mohon tunggu beberapa detik sebelum mengirim lagi.", true); return; }

      var ktp = document.getElementById("vsKtp").value.replace(/\D/g, "");
      var hp = document.getElementById("vsNoHp").value.replace(/\D/g, "");
      var tglMulai = document.getElementById("vsTglMulai").value;
      var tglSelesai = document.getElementById("vsTglSelesai").value;
      if (ktp.length !== 16) { vsStatus("Nomor KTP/NIK harus 16 digit angka.", true); return; }
      if (hp.length < 8) { vsStatus("Nomor HP/WhatsApp tidak valid.", true); return; }
      if (tglSelesai && tglSelesai < tglMulai) { vsStatus("Tanggal selesai tidak boleh sebelum tanggal mulai.", true); return; }

      btn.disabled = true;
      btn.textContent = "Mengirim...";
      vsStatus("Menyiapkan nomor SIK...", false);
      try {
        // Ambil nomor & kode terbaru tepat sebelum kirim, agar nomor selalu melanjutkan dari data terakhir.
        var res = await fetchDenganBatasWaktu(SIK_GAS_URL, 10000);
        var json = await res.json();
        if (!json || json.status !== "success") throw new Error("gagal-nomor");
        var nomor = sikHitungKelanjutan(json.data || []);
        var kode = json.nextKode || "";
        var formatTgl = function(iso) {
          if (!iso) return "";
          var p = iso.split("-");
          return p.length === 3 ? (p[2] + "/" + p[1] + "/" + p[0]) : iso;
        };
        var payload = {
          kode: kode,
          nomor: nomor,
          nama: vsBersih(document.getElementById("vsNama").value, 80),
          badan: vsBersih(document.getElementById("vsBadan").value, 100),
          alamat: vsBersih(document.getElementById("vsAlamat").value, 200),
          ktp: ktp,
          noHp: hp,
          tanggal: formatTgl(tglMulai),
          tanggalSd: formatTgl(tglSelesai),
          waktu: document.getElementById("vsWaktuMulai").value.replace(":", "."),
          waktuSd: vsBersih(document.getElementById("vsWaktuSelesai").value, 20),
          pekerjaan: vsBersih(document.getElementById("vsPekerjaan").value, 300),
          lokasi: vsBersih(document.getElementById("vsLokasi").value, 120)
        };
        await fetch(SIK_GAS_URL, { method: "POST", mode: "no-cors", body: JSON.stringify(payload) });
        sessionStorage.setItem("vs_sik_terakhir", String(Date.now()));
        document.getElementById("vsNomorSukses").textContent = nomor;
        document.getElementById("vsFormCard").style.display = "none";
        document.getElementById("vsSukses").style.display = "block";
        document.getElementById("vendorSikRoot").scrollTop = 0;
        vsStatus("", false);
      } catch (err) {
        vsStatus("Gagal mengirim. Periksa koneksi internet lalu coba lagi.", true);
      } finally {
        btn.disabled = false;
        btn.textContent = "Kirim Permohonan";
      }
    }

    (function initVendorSik() {
      var f = document.getElementById("vsForm");
      if (!f) return;
      f.addEventListener("submit", vsKirim);
      if (MODE_VENDOR_SIK) {
        var d = new Date();
        var iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
        document.getElementById("vsTglMulai").min = iso;
        document.getElementById("vsTglSelesai").min = iso;
        document.title = "Permohonan SIK - Building Management KPDJP";
      }
    })();

    function cetakSikFormatA4() {
      sikcTerpilih = {};
      document.getElementById("sikcPassword").value = "";
      document.getElementById("sikcStatusPw").textContent = "";
      document.getElementById("sikcStatusPw").className = "sikc-status";
      document.getElementById("sikcTahapPassword").style.display = "block";
      document.getElementById("sikcTahapPilih").style.display = "none";
      document.getElementById("modalCetakSik").classList.add("aktif");
      setTimeout(function() { document.getElementById("sikcPassword").focus(); }, 50);
    }

    function tutupCetakSik() {
      document.getElementById("modalCetakSik").classList.remove("aktif");
      document.getElementById("sikcPassword").value = "";
      document.getElementById("sikcTahapPassword").style.display = "block";
      document.getElementById("sikcTahapPilih").style.display = "none";
      sikcTerpilih = {};
    }

    function verifikasiPasswordCetakSik() {
      var st = document.getElementById("sikcStatusPw");
      var sisa = Math.ceil((sikcKunciSampai - Date.now()) / 1000);
      if (sisa > 0) {
        st.className = "sikc-status err";
        st.textContent = "Terlalu banyak percobaan. Coba lagi dalam " + sisa + " detik.";
        return;
      }
      var pw = document.getElementById("sikcPassword").value;
      if (!pw) { st.className = "sikc-status err"; st.textContent = "Password wajib diisi."; return; }
      sikcHashTeks(pw).then(function(h) {
        if (h === SIK_PASSWORD_HASH) {
          sikcSalahPw = 0;
          document.getElementById("sikcPassword").value = "";
          document.getElementById("sikcTahapPassword").style.display = "none";
          document.getElementById("sikcTahapPilih").style.display = "block";
          document.getElementById("sikcCari").value = "";
          renderDaftarCetakSik();
        } else {
          sikcSalahPw++;
          if (sikcSalahPw >= SIK_BATAS_SALAH_PW) {
            sikcSalahPw = 0;
            sikcKunciSampai = Date.now() + SIK_KUNCI_DETIK * 1000;
            st.textContent = "Password salah berulang kali. Dikunci " + SIK_KUNCI_DETIK + " detik.";
          } else {
            st.textContent = "Password salah.";
          }
          st.className = "sikc-status err";
          document.getElementById("sikcPassword").value = "";
        }
      }).catch(function() {
        st.className = "sikc-status err";
        st.textContent = "Browser tidak mendukung verifikasi password (gunakan HTTPS).";
      });
    }

    function sikcDaftarTampil() {
      var kw = (document.getElementById("sikcCari").value || "").toLowerCase().trim();
      var list = sikRecords.map(function(r, i) { return { r: r, i: i }; });
      list = list.filter(function(x) {
        if (!kw) return true;
        var teks = [x.r.formattedNomor, x.r.nomor, x.r.nama, x.r.badan, x.r.lokasi, x.r.pekerjaan].join(" ").toLowerCase();
        return teks.indexOf(kw) !== -1;
      });
      return list;
    }

    function renderDaftarCetakSik() {
      var box = document.getElementById("sikcDaftar");
      var list = sikcDaftarTampil();
      if (!list.length) {
        box.innerHTML = '<div style="padding:14px; text-align:center; color:var(--muted); font-size:12.5px;">Tidak ada data SIK.</div>';
      } else {
        box.innerHTML = list.map(function(x) {
          var cek = sikcTerpilih[x.i] ? " checked" : "";
          return '<label class="sikc-item"><input type="checkbox" data-idx="' + x.i + '"' + cek + ' onchange="toggleCetakSik(' + x.i + ', this.checked)" />' +
            '<div><b>' + escapeHtml(x.r.formattedNomor || x.r.nomor || "-") + '</b>' +
            '<span>' + escapeHtml(x.r.nama || "-") + ' • ' + escapeHtml(x.r.badan || "-") + ' • ' + escapeHtml(x.r.tanggal || "-") + '</span></div></label>';
        }).join("");
      }
      updateStatusPilihCetakSik();
    }

    function toggleCetakSik(idx, on) {
      if (on) sikcTerpilih[idx] = true; else delete sikcTerpilih[idx];
      updateStatusPilihCetakSik();
    }

    function pilihSemuaCetakSik(on) {
      sikcDaftarTampil().forEach(function(x) {
        if (on) sikcTerpilih[x.i] = true; else delete sikcTerpilih[x.i];
      });
      renderDaftarCetakSik();
    }

    function updateStatusPilihCetakSik() {
      var n = Object.keys(sikcTerpilih).length;
      var st = document.getElementById("sikcStatusPilih");
      st.className = "sikc-status";
      st.textContent = n + " surat dipilih.";
    }

    function sikcMuatGambar(url) {
      return new Promise(function(resolve) {
        var img = new Image();
        var selesai = false;
        var t = setTimeout(function() { if (!selesai) { selesai = true; resolve(""); } }, 4000);
        img.onload = function() { if (!selesai) { selesai = true; clearTimeout(t); resolve(url); } };
        img.onerror = function() { if (!selesai) { selesai = true; clearTimeout(t); resolve(""); } };
        img.src = url;
      });
    }

    var SIK_NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    var SIK_NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

    function sikcDua(n) { return (n < 10 ? "0" : "") + n; }

    function sikcTanggalPanjang(str) {
      var d = sikParseDate(str);
      if (!d) return String(str || "-");
      return SIK_NAMA_HARI[d.getDay()] + ", " + sikcDua(d.getDate()) + " " + SIK_NAMA_BULAN[d.getMonth()] + " " + d.getFullYear();
    }

    function sikcTanggalHariIni() {
      var d = new Date();
      return sikcDua(d.getDate()) + " " + SIK_NAMA_BULAN[d.getMonth()] + " " + d.getFullYear();
    }

    // Semua posisi di bawah (dalam pt) disalin dari PDF halaman "Cetak" Google Sheet agar hasilnya sama persis.
    var SIK_PUSAT = 316.4;
    function sikcT(x, top, size, html, cls, extra) {
      return '<div class="a ' + (cls || '') + '" style="left:' + x + 'pt;top:' + (top - 0.117 * size).toFixed(2) + 'pt;font-size:' + size + 'pt;' + (extra || '') + '">' + html + '</div>';
    }
    function sikcC(top, size, html, cls, xc) {
      return sikcT(xc || SIK_PUSAT, top, size, html, (cls || '') + ' c');
    }
    function sikcH(x1, y, x2) {
      return '<div class="h" style="left:' + x1 + 'pt;top:' + y + 'pt;width:' + (x2 - x1) + 'pt;"></div>';
    }
    function sikcV(x, y1, y2) {
      return '<div class="v" style="left:' + x + 'pt;top:' + y1 + 'pt;height:' + (y2 - y1) + 'pt;"></div>';
    }
    function sikcI(src, x, y, w, h) {
      return src ? '<img class="im" src="' + escapeHtml(src) + '" alt="" style="left:' + x + 'pt;top:' + y + 'pt;width:' + w + 'pt;height:' + h + 'pt;" />' : '';
    }

    // Kotak paraf "Mulai Bekerja" / "Selesai"
    function sikcKotak(judul, k) {
      var s = '';
      s += sikcH(49.7, k.atas, 529.1) + sikcH(49.7, k.hdr, 529.1);
      if (k.tengah) s += sikcH(49.7, k.tengah, 529.1);
      s += sikcH(49.7, k.bawah, 529.1);
      s += sikcV(49.9, k.atas - 0.3, k.bawah + 0.2) + sikcV(528.9, k.atas - 0.3, k.bawah + 0.2) + sikcV(245.6, k.atas - 0.3, k.bawah + 0.2);
      [151.2, 340.0, 434.5].forEach(function(x) { s += sikcV(x, k.hdr - 0.2, k.bawah + 0.2); });
      s += sikcC(k.tHdr, 9.2, judul, '', 147.75) + sikcC(k.tHdr, 9.2, 'Mengetahui', '', 387.25);
      s += sikcC(k.tLbl, 9.2, 'Hari/Tanggal', '', 100.55) + sikcC(k.tLbl, 9.2, 'Jam', '', 198.45) +
           sikcC(k.tLbl, 9.2, 'Building Management', '', 292.8) + sikcC(k.tLbl, 9.2, 'Pengawas Teknis', '', 387.25) +
           sikcC(k.tLbl, 9.2, 'Security', '', 481.65);
      return s;
    }

    function sikcBangunSurat(row, g) {
      var tgl = sikcTanggalPanjang(row.tanggal);
      if (row.tanggalSd && String(row.tanggalSd).trim() !== String(row.tanggal || "").trim()) {
        tgl += " s/d " + sikcTanggalPanjang(row.tanggalSd);
      }
      var waktu = String(row.waktu || "-").trim();
      var wSd = String(row.waktuSd || "").trim();
      var teksWaktu = waktu + (wSd ? " s/d " + wSd : "");
      var e = escapeHtml;
      var nomor = e(row.formattedNomor || row.nomor || "-");
      var VW = 'width:329pt;';
      var s = '';

      // Logo & kop surat
      s += sikcI(g.logo, 77.2, 54.1, 75.2, 75.2);
      s += sikcC(56.7, 9.2, 'KEMENTERIAN KEUANGAN REPUBLIK INDONESIA', 'b');
      s += sikcC(70.0, 9.2, 'DIREKTORAT JENDERAL PAJAK', 'b');
      s += sikcC(83.2, 9.2, 'SEKRETARIAT DIREKTORAT JENDERAL', 'b');
      s += sikcC(95.1, 6.6, 'JALAN JENDERAL GATOT SOEBROTO KAV. 40-42 JAKARTA 12190');
      s += sikcC(104.5, 6.6, 'TELEPON (021) 5250208, 5251609; FAKSIMILE (021) 5254701; SITUS www.pajak.go.id;');
      s += sikcC(113.8, 6.6, 'LAYANAN INFORMASI DAN PENGADUAN KRING PAJAK 1500200;');
      s += sikcC(122.7, 5.9, '<span style="font-size:5.2pt;margin-right:3.5pt;">EMAIL</span>pengaduan@pajak.go.id; informasi@pajak.go.id');
      s += sikcH(261.1, 130.1, 403.2);
      s += '<div class="h" style="left:49.7pt;top:135.2pt;width:479.4pt;border-top-width:1px;"></div>';

      // Judul
      s += sikcC(159.5, 9.2, 'SURAT IZIN');
      s += sikcC(172.7, 9.2, 'NOMOR&nbsp; ' + nomor);

      // Isi
      s += sikcT(51.6, 211.6, 9.2, 'Dengan ini memberikan izin ' + e(row.badan || row.nama || '-') + ' untuk melaksanakan pekerjaan ' + e(row.pekerjaan || '-') + ' pada :', 'w', 'width:477.5pt;');
      s += sikcT(90.0, 250.4, 9.2, 'Tanggal') + sikcT(189.3, 250.4, 9.2, ':') + sikcT(200.1, 250.4, 9.2, e(tgl), 'w', VW);
      s += sikcT(90.0, 263.7, 9.2, 'Waktu') + sikcT(189.3, 263.7, 9.2, ':') + sikcT(200.1, 263.7, 9.2, e(teksWaktu), 'w', VW);
      s += sikcT(90.0, 277.0, 9.2, 'Lokasi') + sikcT(189.3, 277.0, 9.2, ':') + sikcT(200.1, 277.0, 9.2, e(row.lokasi || '-'), 'w', VW);
      s += sikcT(51.6, 300.6, 9.2, 'Penanggung jawab pekerjaan tersebut di atas adalah:');
      s += sikcT(90.0, 324.2, 9.2, 'Nama') + sikcT(189.3, 324.2, 9.2, ':') + sikcT(200.1, 324.2, 9.2, e(row.nama || '-'), 'w', VW);
      s += sikcT(90.0, 337.5, 9.2, 'Alamat') + sikcT(189.3, 337.5, 9.2, ':') + sikcT(200.1, 337.5, 9.2, e(row.alamat || '-'), 'w', VW);
      s += sikcT(90.0, 361.1, 9.2, 'No. Identitas/NIP') + sikcT(189.3, 361.1, 9.2, ':') + sikcT(200.1, 361.1, 9.2, e(row.ktp || '-'), 'w', VW);
      s += sikcT(90.0, 374.4, 9.2, 'Kontak') + sikcT(189.3, 374.4, 9.2, ':') + sikcT(200.1, 374.4, 9.2, e(row.noHp || '-'), 'w', VW);
      s += sikcT(51.6, 401.4, 9.2, 'Apabila pekerjaan telah diselesaikan, penanggung jawab pekerjaan menyelesaikan administrasi berita acara serah terima dengan Building Management Kantor Pusat Direktorat Jenderal Pajak.', 'w', 'width:477.5pt;');
      s += sikcT(51.6, 428.9, 9.2, 'Demikian surat izin ini dibuat untuk digunakan sebagaimana mestinya.');

      // Tanda tangan, stempel
      s += sikcT(373.2, 452.5, 9.2, e(SIK_PEJABAT.kota) + ', ' + sikcTanggalHariIni());
      s += sikcT(373.2, 465.8, 9.2, e(SIK_PEJABAT.jabatan));
      s += sikcI(g.ttd, 368.3, 476.0, 91.0, 55.1);
      s += sikcI(g.stempel, 308.3, 437.6, 132.8, 118.1);
      s += sikcT(373.2, 530.7, 9.2, e(SIK_PEJABAT.nama));
      s += sikcT(373.2, 544.0, 9.2, e(SIK_PEJABAT.nip));

      // Kotak paraf
      s += sikcKotak('Mulai Bekerja', { atas: 564.8, hdr: 578.0, tengah: 0, bawah: 643.0, tHdr: 567.6, tLbl: 580.9 });
      s += sikcKotak('Selesai', { atas: 653.3, hdr: 666.6, tengah: 679.8, bawah: 731.5, tHdr: 656.1, tLbl: 669.4 });

      // Footer
      s += sikcT(51.6, 744.6, 9.2, e(SIK_KODE_ARSIP));

      return '<div class="sik-page">' + s + '</div>';
    }

    // Nama file PDF otomatis saat "Simpan sebagai PDF": No. SIK - Nama PT - Pekerjaan - Lokasi
    function sikcBersihNama(t) {
      return String(t || "").replace(/[\\\/:*?"<>|\r\n\t]+/g, "-").replace(/\s+/g, " ").replace(/-{2,}/g, "-").trim();
    }
    function sikcNamaFile(idxs) {
      var r = sikRecords[idxs[0]];
      var nomor = sikcBersihNama(r.formattedNomor || r.nomor);
      var nama;
      if (idxs.length === 1) {
        nama = [nomor, sikcBersihNama(r.badan || r.nama), sikcBersihNama(r.pekerjaan), sikcBersihNama(r.lokasi)]
          .filter(function(x) { return x; }).join(" - ");
      } else {
        var akhir = sikRecords[idxs[idxs.length - 1]];
        nama = "SIK " + idxs.length + " surat - " + nomor + " s.d. " + sikcBersihNama(akhir.formattedNomor || akhir.nomor);
      }
      return nama.length > 150 ? nama.slice(0, 150).trim() : nama;
    }

    function jalankanCetakSik() {
      var idxs = Object.keys(sikcTerpilih).map(Number).sort(function(a, b) { return a - b; });
      var st = document.getElementById("sikcStatusPilih");
      if (!idxs.length) { st.className = "sikc-status err"; st.textContent = "Pilih minimal satu nomor SIK."; return; }
      var btn = document.getElementById("sikcBtnCetak");
      btn.disabled = true;
      st.className = "sikc-status";
      st.textContent = "Menyiapkan surat...";
      Promise.all([sikcMuatGambar(SIK_IMG_LOGO), sikcMuatGambar(SIK_IMG_TTD), sikcMuatGambar(SIK_IMG_STEMPEL)]).then(function(res) {
        var g = { logo: res[0], ttd: res[1], stempel: res[2] };
        var area = document.getElementById("sikPrintArea");
        area.innerHTML = idxs.map(function(i) { return sikcBangunSurat(sikRecords[i], g); }).join("");
        var judulAsli = document.title;
        var bersihkan = function() {
          area.innerHTML = "";
          document.title = judulAsli;
          window.removeEventListener("afterprint", bersihkan);
        };
        document.title = sikcNamaFile(idxs);
        window.addEventListener("afterprint", bersihkan);
        document.getElementById("modalCetakSik").classList.remove("aktif");
        setTimeout(function() { window.print(); }, 150);
        btn.disabled = false;
        sikcTerpilih = {};
        document.getElementById("sikcTahapPassword").style.display = "block";
        document.getElementById("sikcTahapPilih").style.display = "none";
      });
    }

    function terapkanDataSik(rawList, nextKodeVal) {
      sikRecords = (rawList || []).map(function(item) {
        return Object.assign({}, item, {
          formattedNomor: sikFormatNomor(item.nomor),
          computedStatus: sikGetStatus(item)
        });
      });
      sikRecords = sikUrutkanTerbaru(sikRecords);
      sikNextKode = nextKodeVal || sikNextKode || "";
      sikFormattedNomor = sikHitungKelanjutan(sikRecords);
      document.getElementById("sikKode").value = sikNextKode;
      document.getElementById("sikNomor").value = sikFormattedNomor;
      updateSikCounters();
      applySikFilters();
    }

    var sikSedangMuat = false;
    var sikTerakhirSegar = 0;
    var SIK_JEDA_BUKA_MS = 30000;      /* buka menu: segarkan jika data lebih tua dari 30 detik */
    var SIK_INTERVAL_AKTIF_MS = 120000; /* selama halaman SIK terbuka: cek tiap 2 menit */

    function segarkanSikBerkala(jedaMin) {
      if (sikSedangMuat || document.hidden) return;
      if (Date.now() - sikTerakhirSegar < jedaMin) return;
      loadSikData(true, true);
    }

    setInterval(function() {
      if (halamanAktif === "surat_izin_vendor") segarkanSikBerkala(SIK_INTERVAL_AKTIF_MS - 5000);
    }, SIK_INTERVAL_AKTIF_MS);
    document.addEventListener("visibilitychange", function() {
      if (!document.hidden && halamanAktif === "surat_izin_vendor") segarkanSikBerkala(SIK_JEDA_BUKA_MS);
    });

    async function loadSikData(paksaSegar, senyap) {
      if (sikSedangMuat) return;
      var adaCache = false;
      if (!paksaSegar) {
        try {
          var rawCache = localStorage.getItem(CACHE_SIK_KEY);
          if (rawCache) {
            var parsed = JSON.parse(rawCache);
            if (parsed && Array.isArray(parsed.data) && parsed.data.length) {
              adaCache = true;
              terapkanDataSik(parsed.data, parsed.nextKode || "");
              if ((Date.now() - (parsed.ts || 0)) < DURASI_CACHE_SIK_MS) { sikTerakhirSegar = parsed.ts || 0; return; }
            }
          }
        } catch (e) {}
      }

      const tbody = document.getElementById("sikTableBody");
      if (!adaCache && !senyap && tbody) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:18px; color:var(--muted);">Memuat data SIK...</td></tr>';
      }

      sikSedangMuat = true;
      try {
        const res = await fetchDenganBatasWaktu(SIK_GAS_URL, 8000);
        const json = await res.json();
        if (json && json.status === "success") {
          sikTerakhirSegar = Date.now();
          var list = json.data || [];
          var nk = json.nextKode || "";
          try {
            localStorage.setItem(CACHE_SIK_KEY, JSON.stringify({ ts: Date.now(), data: list, nextKode: nk }));
          } catch (e) {}
          terapkanDataSik(list, nk);
        } else if (!adaCache && tbody) {
          tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:18px; color:#dc2626;">Gagal memuat data SIK.</td></tr>';
        }
      } catch (e) {
        if (!adaCache && tbody) {
          tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:18px; color:#dc2626;">Koneksi data SIK lambat/gagal. Klik Refresh untuk mencoba lagi.</td></tr>';
        }
      } finally {
        sikSedangMuat = false;
      }
    }

    function updateSikCounters() {
      const aktif = sikRecords.filter(function(r) { return r.computedStatus === "AKTIF"; }).length;
      const nonaktif = sikRecords.filter(function(r) { return r.computedStatus === "NONAKTIF"; }).length;
      document.getElementById("sikCountAll").textContent = sikRecords.length;
      document.getElementById("sikCountAktif").textContent = aktif;
      document.getElementById("sikCountNonaktif").textContent = nonaktif;
    }

    function applySikFilters() {
      const kw = ((document.getElementById("sikSearchInput") && document.getElementById("sikSearchInput").value) || "").toLowerCase().trim();
      const list = sikRecords.filter(function(r) {
        const okSt = sikActiveStatus === "ALL" || r.computedStatus === sikActiveStatus;
        const okTxt = !kw ||
          String(r.formattedNomor || "").toLowerCase().indexOf(kw) !== -1 ||
          String(r.nomor || "").toLowerCase().indexOf(kw) !== -1 ||
          String(r.nama || "").toLowerCase().indexOf(kw) !== -1 ||
          String(r.badan || "").toLowerCase().indexOf(kw) !== -1 ||
          String(r.pekerjaan || "").toLowerCase().indexOf(kw) !== -1 ||
          String(r.lokasi || "").toLowerCase().indexOf(kw) !== -1;
        return okSt && okTxt;
      });
      renderSikTable(list);
    }

    function renderSikTable(data) {
      const tbody = document.getElementById("sikTableBody");
      const foot = document.getElementById("sikFooterInfo");
      if (foot) foot.textContent = "Menampilkan " + (data ? data.length : 0) + " dari " + sikRecords.length + " entri SIK";
      if (!tbody) return;
      if (!data || !data.length) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:18px; color:var(--muted);">Tidak ada data SIK yang sesuai.</td></tr>';
        return;
      }
      tbody.innerHTML = data.map(function(row, idx) {
        const isNonaktif = row.computedStatus === "NONAKTIF";
        const badge = isNonaktif
          ? '<span class="badge-gender" style="background:#fee2e2;color:#b91c1c;">NONAKTIF</span>'
          : '<span class="badge-gender" style="background:#dcfce7;color:#15803d;">AKTIF</span>';
        const tglHtml = row.tanggalSd
          ? '<div>' + escapeHtml(row.tanggal || "-") + '</div><div style="font-size:10.5px;color:var(--muted);">s.d. ' + escapeHtml(row.tanggalSd) + '</div>'
          : '<div>' + escapeHtml(row.tanggal || "-") + '</div>';
        const wktHtml = row.waktuSd
          ? '<div>' + escapeHtml(row.waktu || "-") + '</div><div style="font-size:10.5px;color:var(--muted);">s.d. ' + escapeHtml(row.waktuSd) + '</div>'
          : '<div>' + escapeHtml(row.waktu || "-") + '</div>';
        return '<tr class="data-row">' +
          '<td>' + (idx + 1) + '</td>' +
          '<td><span class="cell-nowrap"><b>' + escapeHtml(row.formattedNomor || "-") + '</b></span></td>' +
          '<td><span class="cell-nowrap"><b>' + escapeHtml(row.nama || "-") + '</b></span></td>' +
          '<td><span class="cell-pendek">' + escapeHtml(row.badan || "-") + '</span></td>' +
          '<td><span class="cell-nowrap">' + escapeHtml(row.noHp || "-") + '</span></td>' +
          '<td>' + tglHtml + '</td>' +
          '<td>' + wktHtml + '</td>' +
          '<td><div class="cell-pendek"><b>' + escapeHtml(row.pekerjaan || "-") + '</b><div style="font-size:10.5px;color:var(--muted);">Lokasi: ' + escapeHtml(row.lokasi || "-") + '</div></div></td>' +
          '<td>' + badge + '</td>' +
          '</tr>';
      }).join("");
    }

    document.getElementById("sikForm").addEventListener("submit", async function(e) {
      e.preventDefault();
      const btn = document.getElementById("sikSubmitBtn");
      btn.disabled = true;
      btn.textContent = "Menyimpan...";
      const nomorInput = document.getElementById("sikNomor").value.trim();
      const tglMulaiRaw = document.getElementById("sikTanggalMulai").value;
      const tglSelesaiRaw = document.getElementById("sikTanggalSelesai").value;
      const formatTgl = function(iso) {
        if (!iso) return "";
        const p = iso.split("-");
        return p.length === 3 ? (p[2] + "/" + p[1] + "/" + p[0]) : iso;
      };
      const payload = {
        kode: sikNextKode,
        nomor: nomorInput,
        nama: document.getElementById("sikNama").value.trim(),
        badan: document.getElementById("sikBadan").value.trim(),
        alamat: document.getElementById("sikAlamat").value.trim(),
        ktp: document.getElementById("sikKtp").value.trim(),
        noHp: document.getElementById("sikNoHp").value.trim(),
        tanggal: formatTgl(tglMulaiRaw),
        tanggalSd: formatTgl(tglSelesaiRaw),
        waktu: document.getElementById("sikWaktuMulai").value.replace(":", "."),
        waktuSd: document.getElementById("sikWaktuSelesai").value.trim(),
        pekerjaan: document.getElementById("sikPekerjaan").value.trim(),
        lokasi: document.getElementById("sikLokasi").value.trim()
      };
      try {
        await fetch(SIK_GAS_URL, {
          method: "POST",
          mode: "no-cors",
          body: JSON.stringify(payload)
        });
        showSikAlert("Data SIK " + nomorInput + " berhasil dikirim ke Google Sheet!", true);
        resetSikFormKeepNumbers();
        document.getElementById("sikFormSection").style.display = "none";
        document.getElementById("toggleSikFormBtn").textContent = "+ Input Data SIK";
        setTimeout(function() { loadSikData(true, true); }, 1000);
      } catch (err) {
        showSikAlert("Gagal mengirim data ke Google Sheets.", false);
      } finally {
        btn.disabled = false;
        btn.textContent = "Simpan ke Google Sheet";
      }
    });

    /* ===== HELPDESK BM: tabel Keluhan / Laporan Pekerjaan / Non-Keluhan (PM) ===== */
    var HD_API = "https://script.google.com/macros/s/AKfycbzhvjtMGsBHmcC4bDWq100dZYiScoTbwlGhg_oasmwxv0Hb7xoBUL5tsijsEs6OVu5wyg/exec";
    var HD_PAGE = 100;
    var HD_AUTO_MS = 20000;
    var HD_FN = { keluhan: "getKeluhanList", laporan: "getLaporanList", pm: "getPmList" };
    var hdTab = "keluhan";
    var hdData = {
      keluhan: { rows: [], names: [], warning: "", exists: true, sig: "", ok: false, shown: HD_PAGE },
      laporan: { rows: [], names: [], warning: "", exists: true, sig: "", ok: false, shown: HD_PAGE },
      pm:      { rows: [], names: [], warning: "", exists: true, sig: "", ok: false, shown: HD_PAGE }
    };
    var hdBusy = false, hdToken = 0, hdGalat = "";

    function hdEsc(v) { return escapeHtml(v == null ? "" : v); }
    function hdDash(v) { return String(v == null ? "" : v).trim() === "-" ? "" : String(v == null ? "" : v); }
    function hdPad(n) { return String(n).padStart(2, "0"); }
    function hdNama(v) {
      return String(v || "").split(/[,;\n&\/]|\s+dan\s+/i).map(function (x) { return x.replace(/\s+/g, " ").trim(); })
        .filter(function (x) { return x && x !== "-"; });
    }
    function hdChips(v) {
      return hdNama(v).map(function (n) { return "<span class='hd-chip'>" + hdEsc(n) + "</span>"; }).join("");
    }
    function hdLok(r) {
      if (r.gedung) return [r.gedung, r.lokasi];
      var s = String(r.lokasi || ""), i = s.indexOf(" - ");
      return i < 0 ? ["", s] : [s.slice(0, i), s.slice(i + 3)];
    }
    function hdTgl(d) { return d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4); }

    function hdBadgeKep(v) {
      var m = { "Mendesak": "hd-rose", "Cukup Mendesak": "hd-amber", "Tidak Mendesak": "hd-green" };
      return "<span class='hd-badge " + (m[v] || "hd-slate") + "'>" + hdEsc(v || "-") + "</span>";
    }
    function hdBadgeKet(v) {
      var s = String(v || "").trim(), l = s.toLowerCase(), c = "hd-slate";
      if (l.indexOf("selesai") === 0) c = "hd-green";
      else if (l.indexOf("sedang") === 0 || l.indexOf("progres") === 0) c = "hd-amber";
      else if (l.indexOf("belum") === 0) c = "hd-rose";
      return "<span class='hd-badge " + c + "'>" + hdEsc(s || "-") + "</span>";
    }
    function hdWarnaKet(v) {
      var s = String(v || "").toLowerCase();
      if (s.indexOf("selesai") !== -1) return "color:#047857;";
      if (s.indexOf("progres") !== -1) return "color:#dc2626;font-weight:700;";
      if (s.indexOf("stock") !== -1 || s.indexOf("vendor") !== -1) return "color:#b45309;";
      return "";
    }

    async function hdPanggil(fn, args) {
      var r;
      try {
        r = await fetch(HD_API, {
          method: "POST",
          redirect: "follow",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ password: "", fn: fn, args: args })
        });
      } catch (e) {
        throw new Error("Tidak bisa terhubung ke Web App Helpdesk (pastikan akses 'Anyone').");
      }
      var body;
      try { body = await r.json(); }
      catch (e) { throw new Error("Respons Web App Helpdesk tidak valid. Cek HD_API dan akses 'Anyone'."); }
      if (!body.ok) throw new Error(body.error || "Permintaan gagal");
      return body.result;
    }

    function hdIsiRentangAwal() {
      var d1 = document.getElementById("hdDari"), d2 = document.getElementById("hdSampai");
      if (!d1 || !d2 || (d1.value && d2.value)) return;
      var n = new Date(), ym = n.getFullYear() + "-" + hdPad(n.getMonth() + 1);
      d1.value = ym + "-01";
      d2.value = ym + "-" + hdPad(new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate());
    }

    function hdRentang() {
      var d1 = document.getElementById("hdDari"), d2 = document.getElementById("hdSampai");
      if (!d1.value || !d2.value) return;
      if (d1.value > d2.value) { var t = d1.value; d1.value = d2.value; d2.value = t; }
      hdMuat(false);
    }

    function hdBuka() {
      hdIsiRentangAwal();
      hdAturKontrol();
      if (!hdData[hdTab].ok) hdMuat(false); else hdRender();
    }

    function bolehUbahData() { return ambilRoleLogin() === NAMA_MANAJEMEN; }

    function hdAturKontrol() {
      var ubah = bolehUbahData() && hdTab === "keluhan";
      var bt = document.getElementById("hdBtnTambah"), th = document.getElementById("hdThAksi");
      if (bt) bt.style.display = ubah ? "" : "none";
      if (th) th.style.display = bolehUbahData() ? "" : "none";
      var kep = document.getElementById("hdFilterKep"), jn = document.getElementById("hdFilterJenis");
      if (kep) kep.style.display = hdTab === "keluhan" ? "" : "none";
      if (jn) jn.style.display = hdTab === "pm" ? "none" : "";
      ["keluhan", "laporan", "pm"].forEach(function (k) {
        var b = document.getElementById("hdTab_" + k), w = document.getElementById("hdWrap_" + k);
        if (b) b.classList.toggle("utama", k === hdTab);
        if (w) w.style.display = k === hdTab ? "" : "none";
      });
    }

    function hdPilihTab(t) {
      hdTab = t;
      hdAturKontrol();
      hdMuat(false);
    }

    function hdIsiJenis() {
      var sel = document.getElementById("hdFilterJenis");
      if (!sel) return;
      var pilih = sel.value, set = {};
      hdData[hdTab].rows.forEach(function (r) { if (r.jenisKerja) set[r.jenisKerja] = 1; });
      var daftar = Object.keys(set).sort();
      if (pilih && !set[pilih]) daftar.push(pilih);
      sel.innerHTML = "<option value=''>Semua Jenis Pekerjaan</option>" +
        daftar.map(function (j) { return "<option value='" + hdEsc(j) + "'>" + hdEsc(j) + "</option>"; }).join("");
      sel.value = pilih;
    }

    /** silent = true: pembaruan otomatis (tabel tidak diganti bila datanya sama). */
    async function hdMuat(silent) {
      hdIsiRentangAwal();
      var from = document.getElementById("hdDari").value, to = document.getElementById("hdSampai").value;
      if (!from || !to) return;
      if (silent && hdBusy) return;
      var t = hdTab, tk = ++hdToken;
      hdBusy = true;
      var btn = document.getElementById("btnRefreshHelpdesk");
      if (!silent) {
        if (btn) { btn.disabled = true; btn.textContent = "Memuat..."; }
        var inf = document.getElementById("infoHelpdesk");
        if (inf) inf.textContent = "— Memuat data...";
      }
      try {
        var res = await hdPanggil(HD_FN[t], [from, to]);
        if (tk !== hdToken) return;
        if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat daftar");
        var sig = JSON.stringify([from, to, res.rows, res.warning, res.sheetNames]);
        var d = hdData[t], berubah = sig !== d.sig || !d.ok || hdGalat;
        hdGalat = "";
        d.sig = sig; d.ok = true;
        if (silent && !berubah) return;
        d.rows = res.rows || []; d.exists = res.exists !== false;
        d.names = res.sheetNames || []; d.warning = res.warning || "";
        if (!silent) d.shown = HD_PAGE;
        hdIsiJenis();
        hdRender();
      } catch (e) {
        if (tk !== hdToken) return;
        if (!silent) { hdGalat = String((e && e.message) || e); hdRender(); }
      } finally {
        if (tk === hdToken) {
          hdBusy = false;
          if (btn) { btn.disabled = false; btn.textContent = "Refresh"; }
        }
      }
    }

    function hdResetPaging() { hdData[hdTab].shown = HD_PAGE; hdRender(); }
    function hdLebihBanyak() { hdData[hdTab].shown += HD_PAGE; hdRender(); }

    function hdSaring() {
      var q = ((document.getElementById("cariHelpdesk") || {}).value || "").toLowerCase().trim();
      var jn = (document.getElementById("hdFilterJenis") || {}).value || "";
      var kep = (document.getElementById("hdFilterKep") || {}).value || "";
      var rows = hdData[hdTab].rows;
      function cocok(r, kunci) {
        return !q || kunci.some(function (k) { return String(r[k] == null ? "" : r[k]).toLowerCase().indexOf(q) !== -1; });
      }
      if (hdTab === "keluhan") {
        return rows.filter(function (r) {
          if (kep && r.kepentingan !== kep) return false;
          if (jn && r.jenisKerja !== jn) return false;
          return cocok(r, ["noWo", "uraian", "bagian", "ext", "gedung", "lokasi", "pelapor", "penanggungJawab", "jenisKerja", "sumber", "keterangan"]);
        });
      }
      if (hdTab === "pm") {
        return rows.filter(function (r) {
          return cocok(r, ["noWo", "timestamp", "keluhan", "jenisKerja", "gedung", "lokasi", "pekerja", "tindakLanjut", "keterangan"]);
        });
      }
      return rows.filter(function (r) {
        if (jn && r.jenisKerja !== jn) return false;
        return cocok(r, ["noWo", "pelapor", "ext", "bagian", "keluhan", "tindakLanjut", "jenisKerja", "lokasiGabung", "pekerja", "keterangan"]);
      });
    }

    function hdBarisKosong(kolom, teks, galat) {
      return "<tr><td colspan='" + kolom + "' style='text-align:center;padding:18px;color:" + (galat ? "#dc2626" : "var(--muted)") + ";'>" + teks + "</td></tr>";
    }

    function hdRender() {
      var t = hdTab, d = hdData[t];
      var tbody = document.getElementById("hdTbl_" + t);
      if (!tbody) return;
      var kolom = t === "keluhan" ? (bolehUbahData() ? 15 : 14) : (t === "laporan" ? 10 : 9);
      var list = hdSaring();
      var tampil = list.slice(0, d.shown);
      var kosong;
      if (hdGalat) kosong = hdBarisKosong(kolom, "Gagal memuat: " + hdEsc(hdGalat), true);
      else if (!d.ok) kosong = hdBarisKosong(kolom, "Memuat data Helpdesk...", false);
      else if (!d.exists) kosong = hdBarisKosong(kolom, "Belum ada sheet pada rentang tanggal ini.", false);
      else kosong = hdBarisKosong(kolom, "Tidak ada data ditemukan.", false);

      var html = "";
      if (!hdGalat && d.ok && d.exists && tampil.length) {
        html = tampil.map(function (r) {
          if (t === "keluhan") {
            return "<tr class='data-row'>" +
              "<td class='hd-nowrap'>" + hdEsc(r.no) + "</td>" +
              "<td class='hd-nowrap'><b>" + hdEsc(r.noWo || "-") + "</b></td>" +
              "<td class='hd-nowrap'>" + hdEsc(r.waktu) + "</td>" +
              "<td class='hd-nowrap'>" + hdEsc(r.pelapor) + "</td>" +
              "<td class='hd-wrap'>" + hdEsc(r.bagian) + "</td>" +
              "<td class='hd-nowrap'>" + hdEsc(r.ext) + "</td>" +
              "<td class='hd-wrap'><b>" + hdEsc(r.uraian) + "</b></td>" +
              "<td class='hd-nowrap'>" + hdEsc(r.jenisKerja) + "</td>" +
              "<td class='hd-nowrap'>" + hdEsc(r.gedung) + "</td>" +
              "<td class='hd-nowrap'>" + hdEsc(r.lokasi) + "</td>" +
              "<td class='hd-nowrap'>" + hdEsc(r.sumber) + "</td>" +
              "<td class='hd-nowrap'>" + hdEsc(hdDash(r.penanggungJawab) || "-") + "</td>" +
              "<td class='hd-pre' style='" + hdWarnaKet(r.keterangan) + "'>" + hdEsc(r.keterangan) + "</td>" +
              "<td class='hd-nowrap'>" + hdBadgeKep(r.kepentingan) + "</td>" +
              (bolehUbahData()
                ? "<td class='hd-nowrap'><button class='btn-mini' onclick=\"hdFormKeluhan(" + Number(r.row) + ",'" + hdEsc(r.monthKey) + "')\">Edit</button> " +
                  "<button class='btn-mini' style='color:#b91c1c;' onclick=\"hdHapusKeluhan(" + Number(r.row) + ",'" + hdEsc(r.monthKey) + "')\">Hapus</button></td>"
                : "") + "</tr>";
          }
          if (t === "laporan") {
            var p = hdDash(r.pelapor), e = hdDash(r.ext);
            return "<tr class='data-row'>" +
              "<td class='hd-nowrap'>" + hdEsc(r.timestamp) + "</td>" +
              "<td class='hd-nowrap'><b>" + hdEsc(r.noWo || "-") + "</b></td>" +
              "<td class='hd-nowrap'>" + (hdEsc(p) || "-") + (e ? "<span class='hd-sub'>Ext " + hdEsc(e) + "</span>" : "") + "</td>" +
              "<td class='hd-wrap'>" + hdEsc(hdDash(r.bagian)) + "</td>" +
              "<td class='hd-wrap'><b>" + hdEsc(r.keluhan) + "</b></td>" +
              "<td class='hd-pre'>" + hdEsc(r.tindakLanjut) + "</td>" +
              "<td class='hd-nowrap'>" + hdEsc(r.jenisKerja) + "</td>" +
              "<td class='hd-wrap'>" + hdEsc(r.lokasiGabung) + "</td>" +
              "<td class='hd-wrap'>" + hdChips(r.pekerja) + "</td>" +
              "<td class='hd-nowrap'>" + hdBadgeKet(r.keterangan) + "</td></tr>";
          }
          var lk = hdLok(r);
          return "<tr class='data-row'>" +
            "<td class='hd-nowrap'>" + hdEsc(r.timestamp) + "</td>" +
            "<td class='hd-nowrap'><b>" + hdEsc(r.noWo || "-") + "</b></td>" +
            "<td class='hd-wrap'><b>" + hdEsc(r.keluhan) + "</b></td>" +
            "<td class='hd-nowrap'>" + hdEsc(r.jenisKerja) + "</td>" +
            "<td class='hd-nowrap'>" + hdEsc(lk[0]) + "</td>" +
            "<td class='hd-wrap'>" + hdEsc(lk[1]) + "</td>" +
            "<td class='hd-wrap'>" + hdChips(r.pekerja) + "</td>" +
            "<td class='hd-pre'>" + hdEsc(r.tindakLanjut) + "</td>" +
            "<td class='hd-nowrap'>" + hdBadgeKet(r.keterangan) + "</td></tr>";
        }).join("");
      }
      tbody.innerHTML = html || kosong;

      var from = (document.getElementById("hdDari") || {}).value, to = (document.getElementById("hdSampai") || {}).value;
      var inf = document.getElementById("infoHelpdesk");
      if (inf) {
        inf.textContent = hdGalat ? "— gagal memuat"
          : "— " + (d.names.length ? "Sheet \"" + d.names.join("\", \"") + "\"" : "Belum ada sheet") +
            (from && to ? " • " + hdTgl(from) + " s/d " + hdTgl(to) : "") + " • terbaru di atas";
      }
      var elBaris = document.getElementById("infoBarisHelpdesk");
      if (elBaris) elBaris.textContent = d.ok && d.exists ? "Menampilkan " + tampil.length + " dari " + list.length + " data" : "Data tampil: 0";
      var more = document.getElementById("hdBtnMore");
      if (more) more.style.display = tampil.length < list.length ? "" : "none";
    }

    /* ----- Tambah / Edit / Hapus Keluhan (hanya Management Office) ----- */
    var hdOpsi = null;
    function hdDatalist(id, arr) {
      var el = document.getElementById(id);
      if (!el) { el = document.createElement("datalist"); el.id = id; document.body.appendChild(el); }
      el.innerHTML = (arr || []).map(function (v) { return "<option value=\"" + hdEsc(v) + "\">"; }).join("");
    }
    async function hdMuatOpsi() {
      if (!hdOpsi) {
        try {
          var r = await hdPanggil("getFormOptions", []);
          hdOpsi = (r && r.data) || {};
        } catch (e) { hdOpsi = {}; }
      }
      var tanpaLain = function (a) { return (a || []).filter(function (v) { return v !== "Lainnya"; }); };
      hdDatalist("dlHdPj", tanpaLain(hdOpsi.penanggungJawab));
      hdDatalist("dlHdJenis", tanpaLain(hdOpsi.jenisKerja));
      hdDatalist("dlHdGedung", tanpaLain(hdOpsi.gedung));
      hdDatalist("dlHdSumber", tanpaLain(hdOpsi.sumber));
      hdDatalist("dlHdKep", hdOpsi.kepentingan || ["Mendesak", "Cukup Mendesak", "Tidak Mendesak"]);
      hdDatalist("dlHdKet", hdOpsi.keterangan);
      hdDatalist("dlHdPelapor", hdOpsi.pelapor);
      hdDatalist("dlHdBagian", hdOpsi.bagian);
      hdDatalist("dlHdLokasi", hdOpsi.lokasi);
    }

    function hdSekarangLokal() {
      var n = new Date();
      return n.getFullYear() + "-" + hdPad(n.getMonth() + 1) + "-" + hdPad(n.getDate()) + "T" + hdPad(n.getHours()) + ":" + hdPad(n.getMinutes());
    }

    async function hdFormKeluhan(row, mk) {
      if (!bolehUbahData()) { alert("Hanya akun Management Office yang dapat mengubah data."); return; }
      var edit = row !== null && row !== undefined;
      var r = null;
      if (edit) {
        r = hdData.keluhan.rows.find(function (x) { return Number(x.row) === Number(row) && String(x.monthKey) === String(mk); });
        if (!r) { alert("Data tidak ditemukan, klik Refresh lalu coba lagi."); return; }
      }
      await hdMuatOpsi();
      var awal = edit ? {
        waktu: r.iso || hdSekarangLokal(), noWoBaru: hdDash(r.noWo), pelapor: hdDash(r.pelapor), bagian: hdDash(r.bagian),
        ext: hdDash(r.ext), gedung: r.gedung, lokasi: r.lokasi, uraian: r.uraian, jenisKerja: r.jenisKerja,
        sumber: r.sumber, penanggungJawab: hdDash(r.penanggungJawab), keterangan: r.keterangan, kepentingan: r.kepentingan
      } : {
        waktu: hdSekarangLokal(), sumber: (hdOpsi.sumber && hdOpsi.sumber[0]) || "Group WA",
        keterangan: "Progres", kepentingan: "Cukup Mendesak"
      };
      var fields = [
        { k: "waktu", label: "Waktu", tipe: "datetime-local", wajib: true },
        { k: "pelapor", label: "Pelapor", list: "dlHdPelapor" },
        { k: "bagian", label: "Bagian (asal pelapor)", list: "dlHdBagian", wajib: true },
        { k: "ext", label: "Ext" },
        { k: "gedung", label: "Gedung", list: "dlHdGedung", wajib: true },
        { k: "lokasi", label: "Detail Lokasi / Lantai", list: "dlHdLokasi", wajib: true },
        { k: "uraian", label: "Uraian Keluhan", wajib: true },
        { k: "jenisKerja", label: "Jenis Pekerjaan", list: "dlHdJenis", wajib: true },
        { k: "sumber", label: "Sumber", list: "dlHdSumber" },
        { k: "penanggungJawab", label: "Penanggung Jawab (opsional)", list: "dlHdPj" },
        { k: "keterangan", label: "Keterangan", list: "dlHdKet" },
        { k: "kepentingan", label: "Kepentingan", list: "dlHdKep", wajib: true },
        { k: "noWoBaru", label: "No WO (opsional)" }
      ];
      bukaForm(edit ? "Edit Keluhan No. " + r.no : "Keluhan Baru", fields, awal, async function (nilai) {
        var data = Object.assign({}, nilai);
        if (edit) { data.row = r.row; data.no = r.no; data.noWo = r.noWo; data.monthKey = r.monthKey; }
        var res = await hdPanggil(edit ? "updateKeluhan" : "saveKeluhan", [data]);
        if (!res || !res.success) throw new Error((res && res.message) || "Gagal menyimpan");
        if (!edit && res.date) {
          var d1 = document.getElementById("hdDari"), d2 = document.getElementById("hdSampai");
          if (res.date < d1.value || res.date > d2.value) {
            var ym = res.monthKey || res.date.slice(0, 7);
            d1.value = ym + "-01";
            d2.value = ym + "-" + hdPad(new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate());
          }
        }
        setTimeout(function () { hdMuat(false); }, 300);
      });
    }

    async function hdHapusKeluhan(row, mk) {
      if (!bolehUbahData()) return;
      var r = hdData.keluhan.rows.find(function (x) { return Number(x.row) === Number(row) && String(x.monthKey) === String(mk); });
      if (!r) { alert("Data tidak ditemukan, klik Refresh lalu coba lagi."); return; }
      if (!confirm("Hapus keluhan No. " + r.no + (r.noWo && r.noWo !== "-" ? " (WO " + r.noWo + ")" : "") + "?\n\n" + r.uraian +
        "\n\nBaris akan dihapus dari spreadsheet (laporannya ikut terhapus) dan tidak dapat dibatalkan.")) return;
      try {
        var res = await hdPanggil("deleteKeluhan", [{ monthKey: r.monthKey, row: r.row, no: r.no, noWo: r.noWo }]);
        if (!res || !res.success) throw new Error((res && res.message) || "Gagal menghapus");
        hdMuat(false);
      } catch (e) {
        alert("Gagal menghapus: " + ((e && e.message) || e));
      }
    }

    setInterval(function () {
      if (halamanAktif === "helpdesk" && !document.hidden) hdMuat(true);
    }, HD_AUTO_MS);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && halamanAktif === "helpdesk") hdMuat(true);
    });

    function pindahHalaman(hal) {
      if (hal === "bmn") {
        bukaPortalBmn();
        return;
      }

      var valid = ["personel", "pelanggaran", "rekap", "helpdesk", "gudang", "buku_saku", "surat_izin_vendor", "kendaraan"];
      halamanAktif = valid.indexOf(hal) !== -1 ? hal : "personel";
      var peta = {
        personel: ["halamanPersonel", "btnMenuDataPersonel"],
        rekap: ["halamanRekap", "btnMenuRekapAbsensi"],
        pelanggaran: ["halamanPelanggaran", "btnMenuPoinPelanggaran"],
        helpdesk: ["halamanHelpdesk", "btnMenuHelpdesk"],
        gudang: ["halamanGudang", "btnMenuGudang"],
        buku_saku: ["halamanBukuSaku", "btnMenuBukuSaku"],
        surat_izin_vendor: ["halamanSuratIzinVendor", "btnMenuSuratIzinVendor"],
        kendaraan: ["halamanKendaraan", "btnMenuKendaraan"]
      };
      Object.keys(peta).forEach(function(k) {
        var sec = document.getElementById(peta[k][0]);
        var btn = document.getElementById(peta[k][1]);
        if (sec) sec.style.display = halamanAktif === k ? "flex" : "none";
        if (btn) btn.classList.toggle("aktif", halamanAktif === k);
      });

      sinkronSubMenuAktif();

      if (halamanAktif === "helpdesk") hdBuka();
      if (halamanAktif === "pelanggaran" && !semuaPelanggaran.length) muatPelanggaran(false);
      if (halamanAktif === "rekap" && !semuaRekap.length) muatRekap(false);
      if (halamanAktif === "surat_izin_vendor") {
        if (!sikRecords.length) loadSikData(false);
        else segarkanSikBerkala(SIK_JEDA_BUKA_MS);
      }
      if (halamanAktif === "gudang") {
        renderTabelGudang();
        if (!dataEng.master) {
          muatEng(false);
        }
      }
      if (halamanAktif === "kendaraan" && !STATE_KENDARAAN.units.length) muatDataKendaraan();
    }

    /* ===== HALAMAN KENDARAAN DINAS (khusus Driver) ===== */
    var APPS_SCRIPT_URL_KENDARAAN = "https://script.google.com/macros/s/AKfycbwwjudjO2ItwOnvc5WsG7Ht4N_ZmTD6hH0Y7quF3QWOlB9XtVAVQeUK_aWSzn_ITAn3HA/exec";
    var STATE_KENDARAAN = { units: [], logs: [], tahunan: [] };

    function drvBadgeKelas(level) {
      if (level === "danger") return "drv-st-danger";
      if (level === "warning") return "drv-st-warning";
      if (level === "safe") return "drv-st-safe";
      return "drv-st-neutral";
    }

    async function muatDataKendaraan() {
      var tbody = document.getElementById("tabelKendaraanBody");
      try {
        var tahun = kdrTahunDipilih();
        var url = APPS_SCRIPT_URL_KENDARAAN + "?year=" + encodeURIComponent(tahun) + "&_t=" + Date.now();
        var res = await fetch(url);
        var data = await res.json();
        if (!data.success) {
          if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:18px; color:var(--muted);">' + escapeHtml(data.message || "Gagal memuat data kendaraan.") + '</td></tr>';
          return;
        }
        STATE_KENDARAAN.units = data.units || [];
        STATE_KENDARAAN.logs = data.logs || [];
        STATE_KENDARAAN.tahunan = data.annual_monitor || [];
        var ringkas = data.summary || {};
        [["kdrKpiTotal", "total_armada"], ["kdrKpiMobil", "total_mobil"], ["kdrKpiMotor", "total_motor"], ["kdrKpiAlert", "perlu_tindakan"]].forEach(function(p) {
          document.getElementById(p[0]).textContent = ringkas[p[1]] || 0;
        });
        kdrIsiFilterDirektorat();
        renderTahunanKendaraan();
        renderRiwayatKendaraan();
        var info = document.getElementById("infoKendaraan");
        if (info) info.textContent = STATE_KENDARAAN.units.length + " unit kendaraan";
        renderTabelKendaraan();
      } catch (e) {
        if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:18px; color:var(--muted);">Gagal terhubung ke Apps Script Kendaraan Dinas.</td></tr>';
      }
    }

    function renderTabelKendaraan() {
      var tbody = document.getElementById("tabelKendaraanBody");
      if (!tbody) return;
      var q = (document.getElementById("cariKendaraan") || {}).value || "";
      q = q.toLowerCase().trim();

      var fJenis = (document.getElementById("kdrFilterJenis") || {}).value || "";
      var fDir = (document.getElementById("kdrFilterDir") || {}).value || "";
      var fStatus = (document.getElementById("kdrFilterStatus") || {}).value || "";

      var rows = STATE_KENDARAAN.units.filter(function(u) {
        if (fJenis && u.jenis !== fJenis) return false;
        if (fDir && u.pengguna_unit !== fDir) return false;
        if (fStatus) {
          var urgent = String(u.request_pegawai || "").toLowerCase() === "urgent request";
          var perlu = urgent || [u.status_servis, u.status_oli, u.status_ban].some(function(s) {
            return s && (s.level === "danger" || s.level === "warning");
          });
          if (fStatus === "ACTION" && !perlu) return false;
          if (fStatus === "REQUEST" && !urgent) return false;
          if (fStatus === "SAFE" && perlu) return false;
        }
        if (!q) return true;
        var hay = [u.id_unit, u.no_polisi, u.merk_tipe, u.nama_sopir_pic, u.pengguna_unit].join(" ").toLowerCase();
        return hay.indexOf(q) !== -1;
      });

      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:18px; color:var(--muted);">Belum ada data kendaraan.</td></tr>';
        return;
      }

      tbody.innerHTML = rows.map(function(u, idx) {
        var jBadge = String(u.jenis).toLowerCase() === "motor"
          ? '<span class="drv-badge drv-badge-motor">Motor</span>'
          : '<span class="drv-badge drv-badge-mobil">Mobil</span>';

        var reqHtml = (String(u.request_pegawai).toLowerCase() === "urgent request" || u.keterangan_request)
          ? '<div class="drv-req-box"><strong>Request Pegawai:</strong> ' + escapeHtml(u.keterangan_request || "Permintaan penggantian/pengecekan mendadak") + '</div>'
          : "";

        return (
          '<tr>' +
            '<td class="drv-col-no">' + (idx + 1) + '</td>' +
            '<td class="drv-col-plat">' +
              '<div class="drv-plat-row"><span class="drv-plat-badge">' + escapeHtml(u.no_polisi) + '</span>' + jBadge + '</div>' +
              '<div class="drv-sub-date">' + escapeHtml(u.id_unit) + ' • ' + escapeHtml(u.merk_tipe || "-") + '</div>' +
            '</td>' +
            '<td class="drv-col-dir"><strong>' + escapeHtml(u.pengguna_unit || "-") + '</strong></td>' +
            '<td>' +
              '<span class="drv-badge ' + drvBadgeKelas(u.status_servis.level) + '">' + escapeHtml(u.status_servis.text) + '</span>' +
              '<div class="drv-sub-date">Jadwal: ' + escapeHtml(u.next_servis || "-") + '</div>' +
            '</td>' +
            '<td class="drv-col-oli">' +
              '<span class="drv-badge ' + drvBadgeKelas(u.status_oli.level) + '">' + escapeHtml(u.status_oli.text) + '</span>' +
              '<div class="drv-sub-date">Jadwal: ' + escapeHtml(u.next_oli || "-") + '</div>' + reqHtml +
            '</td>' +
            '<td>' +
              '<span class="drv-badge ' + drvBadgeKelas(u.status_ban.level) + '">' + escapeHtml(u.status_ban.text) + '</span>' +
              '<div class="drv-sub-date">Jadwal: ' + escapeHtml(u.next_ban || "-") + '</div>' +
            '</td>' +
            '<td>' + aksiKendaraanHtml(u) + '</td>' +
          '</tr>'
        );
      }).join("");
    }

    /* ===== KENDARAAN DINAS: tambah / edit / hapus (khusus akses penuh) ===== */
    function bolehUbahKendaraan() { return ambilRoleLogin() === NAMA_MANAJEMEN; }

    function aksiKendaraanHtml(u) {
      if (!bolehUbahKendaraan()) return '<span style="color:var(--muted); font-size:11px;">Khusus Admin</span>';
      var id = escapeHtml(u.id_unit || "");
      return '<div class="kdr-aksi">' +
        '<button type="button" class="kdr-btn catat" onclick="bukaFormRawat(\'' + id + '\')">Catat</button>' +
        '<button type="button" class="kdr-btn" onclick="bukaFormKendaraan(\'' + id + '\')">Edit</button>' +
        '<button type="button" class="kdr-btn hapus" onclick="hapusKendaraan(\'' + id + '\')">Hapus</button>' +
      '</div>';
    }

    var kdrIdEdit = null;

    function kdrStatus(msg, jenis) {
      var el = document.getElementById("kdrStatus");
      if (!el) return;
      el.textContent = msg || "";
      el.className = "fm-status" + (jenis ? " " + jenis : "");
    }

    /* Ubah berbagai format tanggal (yyyy-mm-dd, dd/mm/yyyy, dd-mm-yyyy, ISO) menjadi yyyy-mm-dd untuk input date */
    function kdrTglKeInput(v) {
      v = String(v || "").trim();
      if (!v || v === "-") return "";
      var m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (m) return m[1] + "-" + m[2] + "-" + m[3];
      m = v.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
      if (m) return m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
      return "";
    }

    function bukaFormKendaraan(idUnit) {
      if (!bolehUbahKendaraan()) return;
      kdrIdEdit = idUnit || null;
      var u = null;
      if (idUnit) {
        u = STATE_KENDARAAN.units.filter(function(x) { return String(x.id_unit) === String(idUnit); })[0] || null;
      }
      document.getElementById("kdrJudul").textContent = u ? ("Edit Unit Kendaraan (" + (u.no_polisi || "") + ")") : "Tambah Unit Kendaraan";
      var f = document.getElementById("kdrIdUnit");
      f.value = u ? (u.id_unit || "") : "";
      f.readOnly = !!u;
      document.getElementById("kdrNoPolisi").value = u ? (u.no_polisi || "") : "";
      document.getElementById("kdrMerkTipe").value = u ? (u.merk_tipe || "") : "";
      document.getElementById("kdrJenis").value = (u && String(u.jenis).toLowerCase() === "motor") ? "Motor" : "Mobil";
      document.getElementById("kdrPengguna").value = u ? (u.pengguna_unit || "") : "";
      document.getElementById("kdrSopir").value = u ? (u.nama_sopir_pic || "") : "";
      document.getElementById("kdrTglServis").value = u ? kdrTglKeInput(u.tgl_servis_terakhir || u.servis_terakhir || u.tgl_servis) : "";
      document.getElementById("kdrTglOli").value = u ? kdrTglKeInput(u.tgl_oli_terakhir || u.oli_terakhir || u.tgl_oli) : "";
      document.getElementById("kdrTglBan").value = u ? kdrTglKeInput(u.tgl_ban_terakhir || u.ban_terakhir || u.tgl_ban) : "";
      document.getElementById("kdrRequest").value = (u && String(u.request_pegawai).toLowerCase() === "urgent request") ? "Urgent Request" : "Normal";
      document.getElementById("kdrKeterangan").value = u ? (u.keterangan_request || "") : "";
      kdrStatus("", "");
      document.getElementById("kdrBtnSimpan").disabled = false;
      document.getElementById("modalKendaraan").classList.add("aktif");
    }

    function tutupFormKendaraan() {
      document.getElementById("modalKendaraan").classList.remove("aktif");
      kdrIdEdit = null;
    }

    async function kirimAksiKendaraan(payload) {
      var r;
      try {
        r = await fetch(APPS_SCRIPT_URL_KENDARAAN, {
          method: "POST",
          redirect: "follow",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload)
        });
      } catch (e) {
        throw new Error("Tidak bisa terhubung ke Apps Script Kendaraan Dinas.");
      }
      var body;
      try { body = await r.json(); }
      catch (e) { throw new Error("Respons Apps Script tidak valid. Pastikan Apps Script sudah mendukung aksi ini."); }
      if (!body.success && !body.ok) throw new Error(body.message || body.error || "Permintaan gagal.");
      return body;
    }

    async function simpanKendaraan() {
      if (!bolehUbahKendaraan()) return;
      var data = {
        id_unit: document.getElementById("kdrIdUnit").value.trim(),
        no_polisi: document.getElementById("kdrNoPolisi").value.trim().toUpperCase(),
        merk_tipe: document.getElementById("kdrMerkTipe").value.trim(),
        jenis: document.getElementById("kdrJenis").value,
        pengguna_unit: document.getElementById("kdrPengguna").value.trim(),
        nama_sopir_pic: document.getElementById("kdrSopir").value.trim(),
        tgl_servis_terakhir: document.getElementById("kdrTglServis").value,
        tgl_oli_terakhir: document.getElementById("kdrTglOli").value,
        tgl_ban_terakhir: document.getElementById("kdrTglBan").value,
        request_pegawai: document.getElementById("kdrRequest").value,
        keterangan_request: document.getElementById("kdrKeterangan").value.trim()
      };
      if (!data.no_polisi) { kdrStatus("No. Polisi wajib diisi.", "err"); return; }

      var dobel = STATE_KENDARAAN.units.some(function(x) {
        return String(x.no_polisi).replace(/\s+/g, "").toUpperCase() === data.no_polisi.replace(/\s+/g, "") &&
               String(x.id_unit) !== String(kdrIdEdit || "");
      });
      if (dobel) { kdrStatus("No. Polisi " + data.no_polisi + " sudah terdaftar.", "err"); return; }

      var btn = document.getElementById("kdrBtnSimpan");
      btn.disabled = true;
      kdrStatus("Menyimpan...", "");
      try {
        await kirimAksiKendaraan({ action: kdrIdEdit ? "edit_unit" : "tambah_unit", unit: data });
        kdrStatus("Berhasil disimpan.", "ok");
        setTimeout(function() { tutupFormKendaraan(); muatDataKendaraan(); }, 600);
      } catch (e) {
        kdrStatus(e.message, "err");
        btn.disabled = false;
      }
    }

    async function hapusKendaraan(idUnit) {
      if (!bolehUbahKendaraan()) return;
      var u = STATE_KENDARAAN.units.filter(function(x) { return String(x.id_unit) === String(idUnit); })[0];
      var nama = u ? (u.no_polisi + (u.merk_tipe ? " - " + u.merk_tipe : "")) : idUnit;
      if (!confirm("Hapus kendaraan " + nama + " dari daftar?")) return;
      try {
        await kirimAksiKendaraan({ action: "hapus_unit", id_unit: idUnit });
        await muatDataKendaraan();
      } catch (e) {
        alert(e.message);
      }
    }

    /* ===== KENDARAAN DINAS: tab Tahunan, Riwayat, dan Catat Perawatan (akses penuh) ===== */
    function kdrTahunDipilih() {
      var sel = document.getElementById("kdrTahun");
      var sekarang = new Date().getFullYear();
      if (!sel) return sekarang;
      if (!sel.options.length) {
        [sekarang - 1, sekarang, sekarang + 1].forEach(function(t) {
          sel.add(new Option(t, t, t === sekarang, t === sekarang));
        });
      }
      return sel.value;
    }

    function pilihTabKendaraan(tab) {
      if (!bolehUbahKendaraan()) tab = "harian";
      var panel = { harian: "kdrPanelHarian", tahunan: "kdrPanelTahunan", riwayat: "kdrPanelRiwayat" };
      Object.keys(panel).forEach(function(k) {
        document.getElementById(panel[k]).style.display = k === tab ? "" : "none";
      });
      document.querySelectorAll("[data-kdrfilter]").forEach(function(el) {
        el.style.display = el.getAttribute("data-kdrfilter") === tab ? "" : "none";
      });
      document.querySelectorAll(".kdr-tab").forEach(function(b) {
        b.classList.toggle("aktif", b.getAttribute("data-kdrtab") === tab);
      });
    }

    function kdrIsiFilterDirektorat() {
      var sel = document.getElementById("kdrFilterDir");
      if (!sel) return;
      var lama = sel.value;
      var daftar = [];
      STATE_KENDARAAN.units.forEach(function(u) {
        if (u.pengguna_unit && daftar.indexOf(u.pengguna_unit) === -1) daftar.push(u.pengguna_unit);
      });
      sel.length = 1;
      daftar.sort().forEach(function(d) { sel.add(new Option(d, d)); });
      sel.value = daftar.indexOf(lama) !== -1 ? lama : "";
    }

    function renderTahunanKendaraan() {
      var tbody = document.getElementById("kdrTahunanBody");
      if (!tbody) return;
      var jenis = document.getElementById("kdrJenisTahunan").value;
      var rows = STATE_KENDARAAN.tahunan.filter(function(r) { return !jenis || r.jenis === jenis; });
      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="19" class="kdr-kosong">Belum ada data matriks tahunan.</td></tr>';
        return;
      }
      var kelas = { DONE: "done", PLANNED: "plan", DUE_NOW: "due", OVERDUE: "over", URGENT: "over" };
      tbody.innerHTML = rows.map(function(r, i) {
        var bulan = (r.months || []).map(function(m) {
          var teks = (m.label && m.label !== "-") ? escapeHtml(m.label) : "—";
          return '<td><span class="kdr-m ' + (kelas[m.status] || "none") + '" title="' + teks + '">' + teks + '</span></td>';
        }).join("");
        return '<tr><td class="drv-col-no">' + (i + 1) + '</td>' +
          '<td><span class="drv-plat-badge">' + escapeHtml(r.no_polisi) + '</span></td>' +
          '<td>' + escapeHtml(r.jenis) + '</td>' +
          '<td>' + escapeHtml(r.pengguna_unit || "-") + '</td>' + bulan +
          '<td><b>' + (Number(r.total_servis) || 0) + '</b></td>' +
          '<td><b>' + (Number(r.total_oli) || 0) + '</b></td>' +
          '<td><b>' + (Number(r.total_ban) || 0) + '</b></td></tr>';
      }).join("");
    }

    function renderRiwayatKendaraan() {
      var tbody = document.getElementById("kdrRiwayatBody");
      if (!tbody) return;
      var q = document.getElementById("kdrCariRiwayat").value.toLowerCase().trim();
      var rows = STATE_KENDARAAN.logs.filter(function(l) {
        return !q || [l.no_polisi, l.direktorat_pengguna, l.jenis_tindakan, l.bengkel_vendor, l.keterangan].join(" ").toLowerCase().indexOf(q) !== -1;
      });
      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="10" class="kdr-kosong">Belum ada riwayat perawatan.</td></tr>';
        return;
      }
      tbody.innerHTML = rows.map(function(l, i) {
        return '<tr><td class="drv-col-no">' + (i + 1) + '</td>' +
          '<td style="white-space:nowrap;">' + escapeHtml(l.timestamp) + '</td>' +
          '<td style="white-space:nowrap;"><span class="drv-plat-badge">' + escapeHtml(l.no_polisi) + '</span></td>' +
          '<td>' + escapeHtml(l.direktorat_pengguna || "-") + '</td>' +
          '<td><strong>' + escapeHtml(l.jenis_tindakan) + '</strong></td>' +
          '<td>' + escapeHtml(l.sumber_pengajuan || "-") + '</td>' +
          '<td>' + escapeHtml(l.km_saat_ini || "-") + '</td>' +
          '<td>' + escapeHtml(l.bengkel_vendor || "-") + '</td>' +
          '<td style="white-space:nowrap;">Rp ' + (Number(l.biaya) || 0).toLocaleString("id-ID") + '</td>' +
          '<td>' + escapeHtml(l.keterangan || "-") + '</td></tr>';
      }).join("");
    }

    var rwtUnitAktif = null;

    function rwtStatus(msg, jenis) {
      var el = document.getElementById("rwtStatus");
      el.textContent = msg || "";
      el.className = "fm-status" + (jenis ? " " + jenis : "");
    }

    function bukaFormRawat(idUnit) {
      if (!bolehUbahKendaraan()) return;
      var u = STATE_KENDARAAN.units.filter(function(x) { return String(x.id_unit) === String(idUnit); })[0];
      if (!u) return;
      rwtUnitAktif = u;
      var d = new Date();
      document.getElementById("rwtUnit").value = u.no_polisi + " — " + u.jenis + " (" + (u.pengguna_unit || "-") + ")";
      document.getElementById("rwtJenis").selectedIndex = 0;
      document.getElementById("rwtSumber").selectedIndex = 0;
      document.getElementById("rwtTanggal").value = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
      document.getElementById("rwtKm").value = "";
      document.getElementById("rwtBengkel").value = "";
      document.getElementById("rwtBiaya").value = "0";
      document.getElementById("rwtKet").value = "";
      document.getElementById("rwtReset").checked = true;
      document.getElementById("rwtBtnSimpan").disabled = false;
      rwtStatus("", "");
      document.getElementById("modalRawat").classList.add("aktif");
    }

    function tutupFormRawat() {
      document.getElementById("modalRawat").classList.remove("aktif");
      rwtUnitAktif = null;
    }

    async function simpanRawat() {
      var u = rwtUnitAktif;
      if (!u || !bolehUbahKendaraan()) return;
      var nilai = function(id) { return document.getElementById(id).value.trim(); };
      if (!nilai("rwtTanggal")) { rwtStatus("Tanggal pelaksanaan wajib diisi.", "err"); return; }
      var btn = document.getElementById("rwtBtnSimpan");
      btn.disabled = true;
      rwtStatus("Menyimpan...", "");
      try {
        await kirimAksiKendaraan({
          action: "record_maintenance",
          email: "admin@kantor.go.id",
          password: "1111",
          data: {
            rowIndex: Number(u.rowIndex),
            id_unit: u.id_unit,
            no_polisi: u.no_polisi,
            direktorat_pengguna: u.pengguna_unit,
            jenis_tindakan: nilai("rwtJenis"),
            sumber_pengajuan: nilai("rwtSumber"),
            tanggal_pelaksanaan: nilai("rwtTanggal"),
            km_saat_ini: nilai("rwtKm"),
            bengkel_vendor: nilai("rwtBengkel"),
            biaya: Number(nilai("rwtBiaya")) || 0,
            keterangan: nilai("rwtKet"),
            reset_request: document.getElementById("rwtReset").checked
          }
        });
        tutupFormRawat();
        await muatDataKendaraan();
      } catch (e) {
        rwtStatus(e.message, "err");
        btn.disabled = false;
      }
    }

    perbaruiTampilanTema();
    setInterval(perbaruiTampilanTema, 1000);

    (function () {
      if (KOLOM_UTAMA.indexOf("Status") === -1) KOLOM_UTAMA.push("Status");

      var tombolRefresh = document.getElementById("btnRefresh");
      if (tombolRefresh && !document.getElementById("filterStatus")) {
        tombolRefresh.insertAdjacentHTML(
          "beforebegin",
          '<select id="filterStatus"><option value="">Semua Status</option></select>'
        );
      }
      var selStatus = document.getElementById("filterStatus");

      function kunciStatus(r) {
        return String((r && r["Status"]) || "").trim() || "__kosong__";
      }

      function bangunStatus() {
        var terpilih = selStatus.value;
        var hitung = {};
        for (var i = 0; i < semuaData.length; i++) {
          var k = kunciStatus(semuaData[i]);
          hitung[k] = (hitung[k] || 0) + 1;
        }
        var daftar = Object.keys(hitung).sort(function (a, b) {
          if (a === "__kosong__") return 1;
          if (b === "__kosong__") return -1;
          return a.localeCompare(b);
        });
        selStatus.innerHTML = '<option value="">Semua Status</option>' + daftar.map(function (k) {
          var label = k === "__kosong__" ? "(Tanpa Status)" : k;
          return '<option value="' + escapeHtml(k) + '">' + escapeHtml(label) + " (" + hitung[k] + ")</option>";
        }).join("");
        selStatus.value = hitung[terpilih] ? terpilih : "";
      }

      var tampilAsli = tampil;
      tampil = function (label) {
        var st = selStatus.value;
        if (!st) return tampilAsli(label);
        var penuh = dataIndeks;
        dataIndeks = penuh.filter(function (it) { return kunciStatus(it.raw) === st; });
        try { tampilAsli(label); } finally { dataIndeks = penuh; }
      };

      var prosesAsli = prosesDataArray;
      prosesDataArray = function (raw, label) {
        prosesAsli(raw, label);
        bangunStatus();
      };

      var judulAsli = perbaruiStatusGenderUI;
      perbaruiStatusGenderUI = function () {
        judulAsli();
        if (selStatus.value) {
          var el = document.getElementById("judulTabel");
          el.textContent += " • Status: " + (selStatus.value === "__kosong__" ? "Tanpa Status" : selStatus.value);
          document.getElementById("kpiCardTotalPersonel").classList.remove("aktif");
        }
      };

      var semuaAsli = tampilkanSemuaPersonelPer50;
      tampilkanSemuaPersonelPer50 = function () {
        selStatus.value = "";
        semuaAsli();
      };

      var formatAsli = formatSel;
      formatSel = function (kolom, nilai, nomorUrut) {
        if (String(kolom).toLowerCase() === "status") {
          var teks = String(nilai || "").trim();
          if (!teks) return "-";
          var aman = escapeHtml(teks);
          var kecil = teks.toLowerCase();
          var tidakAktif = /non|tidak|resign|keluar|berhenti|cuti/.test(kecil);
          var warna = tidakAktif
            ? "background:#fee2e2;color:#b91c1c;"
            : (kecil.indexOf("aktif") !== -1
                ? "background:#dcfce7;color:#15803d;"
                : "background:var(--pill-bg);color:var(--pill-text);");
          return '<span class="badge-gender" style="' + warna + '">' + aman + "</span>";
        }
        return formatAsli(kolom, nilai, nomorUrut);
      };

      selStatus.addEventListener("change", function () {
        batasTampil = BATAS_AWAL;
        tampil();
      });

      if (semuaData.length) {
        prosesDataArray(semuaData, "(memperbarui kolom Status...)");
        if (!("Status" in semuaData[0])) muat(true);
      }
    })();

    var SPREADSHEET_REKAP_ID = "1CYH79PNQqZFxoOPihFJmGE-CSyrrv_6Hio-MWhkNghk";
    var GID_REKAP = "627860729";
    var URL_REKAP = "https://script.google.com/macros/s/AKfycbxhvoMeizBz2-jVa-rVxzAnd-PerwaQ019DMxItNQxBWIKNqA2aJf8YuqvpTmxkBjS2/exec";
    var CACHE_REKAP_KEY = "cacheRekapAbsensiKpdjp2027_v4";
    var DURASI_CACHE_REKAP_MS = 15 * 60 * 1000;
    var bulanRekap = [];
    var kolomRekapTampilTerakhir = [];
    var barisRekapTampilTerakhir = [];

    var BATAS_REKAP_AWAL = 50;
    var batasRekapTampil = BATAS_REKAP_AWAL;
    var timerKetikRekap = null;
    var semuaRekap = [];
    var rekapIndeks = [];
    var hasilRekapTerakhir = [];
    var barisRekapDitampilkan = [];
    var kolomRekap = [];
    var filterGenderRekapAktif = "";
    var bulanRekapAktif = "";
    var jumlahDivisiRekapTetap = {"Management Office":12,"Engineering":73,"Security":298,"Housekeeping":357,"Banquet":15,"Driver":40,"Receptionist":12};

    function normHeaderRekap(k) {
      return String(k || "").trim().toLowerCase().replace(/\s+/g, " ");
    }

    function isKolomRekapRingkas(kolom) {
      var low = normHeaderRekap(kolom);
      return (
        low.indexOf("jumlah hari kerja") !== -1 ||
        low.indexOf("hadir (hari)") !== -1 ||
        low.indexOf("sakit (dengan surat dokter)") !== -1 ||
        low.indexOf("cuti tahunan") !== -1 ||
        low.indexOf("cuti tambahan") !== -1 ||
        low === "izin" ||
        low.indexOf("mangkir") !== -1 ||
        low.indexOf("alpa") !== -1 ||
        low.indexOf("selisih") !== -1 ||
        low.indexOf("persentase kehadiran") !== -1
      );
    }

    function labelHeaderRekapRingkas(kolom) {
      var low = normHeaderRekap(kolom);
      if (low.indexOf("jumlah hari kerja") !== -1) return "Hari Kerja";
      if (low.indexOf("hadir (hari)") !== -1) return "Hadir";
      if (low.indexOf("sakit (dengan surat dokter)") !== -1) return "Sakit (SD)";
      if (low.indexOf("cuti tahunan") !== -1) return "Cuti Thn";
      if (low.indexOf("cuti tambahan") !== -1) return "Cuti Tmb";
      if (low === "izin") return "Izin";
      if (low.indexOf("mangkir") !== -1 || low.indexOf("alpa") !== -1) return "Alpa";
      if (low.indexOf("selisih") !== -1) return "Selisih";
      if (low.indexOf("persentase kehadiran") !== -1) return "% Hadir";
      return kolom;
    }

    function rekapNilai(r, daftarKunci) {
      if (!r) return "";
      var peta = {};
      Object.keys(r).forEach(function(k) { peta[String(k).trim().toLowerCase()] = r[k]; });
      for (var i = 0; i < daftarKunci.length; i++) {
        var v = peta[daftarKunci[i]];
        if (v !== undefined && v !== null && String(v).trim() !== "") return String(v).trim();
      }
      return "";
    }

    function rekapKamusPersonel() {
      var byNip = {}, byNama = {};
      (Array.isArray(semuaData) ? semuaData : []).forEach(function(r) {
        var nip = getNip(r);
        if (nip && nip !== "-" && nip !== "0") byNip[nip.toLowerCase()] = r;
        var nm = normalisasiNamaOrang(r["Nama Lengkap (Sesuai KTP)"] || r.Nama || r.nama || "");
        if (nm) byNama[nm] = r;
      });
      return { byNip: byNip, byNama: byNama };
    }

    function rekapAdaKolom(daftar, nama) {
      var n = nama.toLowerCase();
      return daftar.some(function(k) { return String(k).trim().toLowerCase() === n; });
    }

    function bangunIndeksRekap() {
      var kamus = rekapKamusPersonel();
      var headerAsli = [];
      semuaRekap.forEach(function(r) {
        Object.keys(r).forEach(function(k) { if (headerAsli.indexOf(k) === -1) headerAsli.push(k); });
      });
      kolomRekap = headerAsli.slice();
      if (!rekapAdaKolom(kolomRekap, "Divisi") && !rekapAdaKolom(kolomRekap, "Devisi")) kolomRekap.push("Divisi");
      var posDivisi = -1;
      kolomRekap.forEach(function(k, i) { var l = String(k).toLowerCase(); if (l === "divisi" || l === "devisi") posDivisi = i; });
      ["Jenis Kelamin", "Status"].forEach(function(k) {
        if (!rekapAdaKolom(kolomRekap, k)) { kolomRekap.splice(posDivisi + 1, 0, k); posDivisi++; }
      });

      rekapIndeks = semuaRekap.map(function(asli) {
        var r = Object.assign({}, asli);
        var nip = rekapNilai(r, ["nip"]);
        var nama = rekapNilai(r, ["nama", "nama pegawai", "nama lengkap (sesuai ktp)", "nama lengkap"]);
        var p = (nip && kamus.byNip[nip.toLowerCase()]) || kamus.byNama[normalisasiNamaOrang(nama)] || null;

        var div = deteksiDivisiDariRow(r);
        if (!div && p) div = p._divTerdeteksi || deteksiDivisiDariRow(p);

        var gender = rekapNilai(r, ["jenis kelamin", "gender"]);
        if (!gender && p) gender = String(p["Jenis Kelamin"] || p["jenis kelamin"] || "").trim();
        var gKecil = String(gender || "").toLowerCase();
        var isLaki = gKecil.indexOf("laki") !== -1;
        var isPerempuan = !isLaki && gKecil.indexOf("perempuan") !== -1;

        var status = p ? String(p.Status || "").trim() : "";
        if (!status) status = rekapNilai(r, ["status"]);

        if (!rekapNilai(r, ["divisi", "devisi"])) r["Divisi"] = div;
        if (!rekapNilai(r, ["jenis kelamin"])) r["Jenis Kelamin"] = gender;
        if (!rekapNilai(r, ["status"]) && status) r["Status"] = status;

        var gabungan = [div];
        kolomRekap.forEach(function(k) {
          var v = r[k];
          if (v !== undefined && v !== null && v !== "") gabungan.push(String(v));
        });

        return {
          raw: r, div: div, isLaki: isLaki, isPerempuan: isPerempuan,
          status: status || "__kosong__",
          teksCari: gabungan.join(" ").toLowerCase()
        };
      });

      document.getElementById("kepalaTabelRekap").innerHTML =
        kolomRekap.map(function(k) {
          var ringkas = isKolomRekapRingkas(k);
          var lbl = labelHeaderRekapRingkas(k);
          return "<th title='" + escapeHtml(k) + "'" + (ringkas ? " style='padding:6px 4px;font-size:9.5px;text-align:center;max-width:68px;white-space:normal;line-height:1.15;'" : "") + ">" + escapeHtml(lbl) + "</th>";
        }).join("");
      bangunDivisiRekap();
      bangunStatusRekap();
    }

    function prosesDataRekap(raw, labelTambahan, bulan) {
      semuaRekap = (Array.isArray(raw) ? raw : []).filter(function(r) {
        var nama = rekapNilai(r, ["nama", "nama pegawai", "nama lengkap (sesuai ktp)", "nama lengkap"]);
        var nip = rekapNilai(r, ["nip"]);
        return nama && nama.charAt(0) !== "#" && nip && nip.charAt(0) !== "#";
      });
      if (Array.isArray(bulan)) bulanRekap = bulan;
      bangunIndeksRekap();
      tampilRekap(labelTambahan);
    }

    function angkaPersen(v) {
      var n = parseFloat(String(v == null ? "" : v).replace("%", "").replace(",", "."));
      return isNaN(n) ? null : n;
    }

    function kolomPersenRekap(k) {
      var l = String(k).trim().toLowerCase();
      return /^(jan|feb|mar|apr|mei|jun|jul|agu|sep|okt|nov|des|januari|februari|maret|april|juni|juli|agustus|september|oktober|november|desember)$/.test(l) || l.indexOf("persentase") !== -1;
    }

    function badgePersen(nilai) {
      var teks = String(nilai == null ? "" : nilai).trim();
      var n = angkaPersen(teks);
      if (!teks || n === null) return "-";
      var warna = n <= 0 ? "background:var(--pill-bg);color:var(--pill-text);"
        : (n >= 95 ? "background:#dcfce7;color:#15803d;"
        : (n >= 85 ? "background:#fef3c7;color:#b45309;" : "background:#fee2e2;color:#b91c1c;"));
      var tampil = teks.indexOf("%") === -1 ? teks + "%" : teks;
      return '<span class="badge-gender" style="' + warna + '">' + escapeHtml(tampil) + "</span>";
    }

    function formatSelRekap(kolom, nilai, no) {
      if (kolomPersenRekap(kolom)) return badgePersen(nilai);
      if (isKolomRekapRingkas(kolom)) {
        var t = String(nilai == null ? "" : nilai).trim();
        return '<span style="display:inline-block;font-size:12px;font-weight:700;white-space:nowrap;">' + escapeHtml(t || "-") + "</span>";
      }
      if (String(kolom).trim().toLowerCase().indexOf("nama") === 0) return formatSel("Nama", nilai, no);
      return formatSel(kolom, nilai, no);
    }

    function pilihBulanRekap(bulan) {
      bulanRekapAktif = bulan || "";
      batasRekapTampil = BATAS_REKAP_AWAL;
      muatRekap(false);
    }

    function bangunDivisiRekap() {
      var listDiv = URUTAN_DIVISI.filter(function(d) { return jumlahDivisiRekapTetap[d] !== undefined; });
      var sel = document.getElementById("filterDivisiRekap");
      var divAktif = sel.value;
      document.getElementById("valRekapTotal").textContent = "807";
      sel.innerHTML = '<option value="">Semua Divisi (807)</option>' + listDiv.map(function(d) { return '<option value="' + escapeHtml(d) + '">' + escapeHtml(d) + ' (' + jumlahDivisiRekapTetap[d] + ')</option>'; }).join("");
      sel.value = divAktif;
      document.getElementById("kartuDivisiRekap").innerHTML = "";
      sinkronSubMenuAktif();
    }

    function bangunStatusRekap() {
      var sel = document.getElementById("filterStatusRekap");
      var terpilih = sel.value;
      var hitung = {};
      rekapIndeks.forEach(function(it) { hitung[it.status] = (hitung[it.status] || 0) + 1; });
      var daftar = Object.keys(hitung).sort(function(a, b) {
        if (a === "__kosong__") return 1;
        if (b === "__kosong__") return -1;
        return a.localeCompare(b);
      });
      sel.innerHTML = '<option value="">Semua Status</option>' + daftar.map(function(k) {
        var label = k === "__kosong__" ? "(Tanpa Status)" : k;
        return '<option value="' + escapeHtml(k) + '">' + escapeHtml(label) + " (" + hitung[k] + ")</option>";
      }).join("");
      sel.value = hitung[terpilih] ? terpilih : "";
    }

    function pilihDivisiRekap(d) {
      batasRekapTampil = BATAS_REKAP_AWAL;
      document.getElementById("filterDivisiRekap").value = d;
      sinkronSubMenuAktif();
      tampilRekap();
    }

    function pilihGenderRekap(g) {
      filterGenderRekapAktif = g || "";
      document.getElementById("filterGenderRekap").value = filterGenderRekapAktif;
      batasRekapTampil = BATAS_REKAP_AWAL;
      tampilRekap();
    }

    function toggleGenderRekap(g) {
      if (filterGenderRekapAktif === g) pilihGenderRekap("");
      else pilihGenderRekap(g);
    }

    function tampilkanSemuaRekapPer50() {
      filterGenderRekapAktif = "";
      bulanRekapAktif = "";
      document.getElementById("filterBulanRekap").value = "";
      document.getElementById("filterGenderRekap").value = "";
      document.getElementById("filterDivisiRekap").value = "";
      document.getElementById("filterStatusRekap").value = "";
      document.getElementById("cariRekap").value = "";
      batasRekapTampil = BATAS_REKAP_AWAL;
      sinkronSubMenuAktif();
      muatRekap(false);
    }

    function perbaruiStatusRekapUI() {
      document.getElementById("kpiRekapLaki").classList.toggle("aktif", filterGenderRekapAktif === "laki");
      document.getElementById("kpiRekapPerempuan").classList.toggle("aktif", filterGenderRekapAktif === "perempuan");
      document.getElementById("kpiRekapSemua").classList.toggle("aktif", filterGenderRekapAktif === "");

      var div = document.getElementById("filterDivisiRekap").value;
      var st = document.getElementById("filterStatusRekap").value;
      var tanpaFilterLain = !filterGenderRekapAktif && !div && !st && !document.getElementById("cariRekap").value.trim();
      document.getElementById("kpiRekapTotal").classList.toggle("aktif", tanpaFilterLain);

      var judul = "Rekap Absensi";
      var samping = "";
      if (bulanRekapAktif) judul += " • " + bulanRekapAktif;
      if (div) {
        judul += " • " + div;
        samping = "— " + (jumlahDivisiRekapTetap[div] || 0) + " personel";
      } else {
        samping = "— Total 807 personel";
      }
      if (filterGenderRekapAktif === "laki") judul += " • Laki - Laki";
      else if (filterGenderRekapAktif === "perempuan") judul += " • Perempuan";
      if (st) judul += " • Status: " + (st === "__kosong__" ? "Tanpa Status" : st);
      document.getElementById("judulTabelRekap").textContent = judul;
      document.getElementById("infoDivisiRekapSamping").textContent = samping;
    }

    function tampilRekap(labelTambahan) {
      var kata = document.getElementById("cariRekap").value.toLowerCase().trim();
      var div = document.getElementById("filterDivisiRekap").value;
      var st = document.getElementById("filterStatusRekap").value;

      var hitungDivHasil = {};
      var tanpaGender = [], jmlLaki = 0, jmlPerempuan = 0;
      rekapIndeks.forEach(function(it) {
        var okK = !kata || it.teksCari.indexOf(kata) !== -1;
        var okS = !st || it.status === st;
        var okG = !filterGenderRekapAktif ||
          (filterGenderRekapAktif === "laki" && it.isLaki) ||
          (filterGenderRekapAktif === "perempuan" && it.isPerempuan);

        if (okK && okS && okG && it.div) {
          hitungDivHasil[it.div] = (hitungDivHasil[it.div] || 0) + 1;
        }

        var okD = !div || it.div === div;
        if (okD && okS && okK) {
          tanpaGender.push(it);
          if (it.isLaki) jmlLaki++;
          else if (it.isPerempuan) jmlPerempuan++;
        }
      });

      var adaFilterAktifRekap = Boolean(kata || st || filterGenderRekapAktif);
      var petaBadgeRekap = {};
      URUTAN_DIVISI.forEach(function(d) {
        petaBadgeRekap[d] = adaFilterAktifRekap ? (hitungDivHasil[d] || 0) : (jumlahDivisiRekapTetap[d] || 0);
      });
      perbaruiBadgeDivisiSidebar("rekap", petaBadgeRekap);

      var saringRaw = [];
      tanpaGender.forEach(function(it) {
        if (filterGenderRekapAktif === "laki" && !it.isLaki) return;
        if (filterGenderRekapAktif === "perempuan" && !it.isPerempuan) return;
        saringRaw.push(it.raw);
      });

      hasilRekapTerakhir = saringRaw;
      perbaruiStatusRekapUI();

      var potongan = saringRaw.slice(0, batasRekapTampil);
      barisRekapDitampilkan = potongan;
      barisRekapTampilTerakhir = potongan.slice();
      var suffix = labelTambahan ? " " + labelTambahan : "";
      var labelGender = filterGenderRekapAktif === "laki" ? " [Laki - Laki]" : (filterGenderRekapAktif === "perempuan" ? " [Perempuan]" : "");

      document.getElementById("infoRekap").textContent =
        "Menampilkan " + potongan.length + " dari " + saringRaw.length + " data cocok" + labelGender +
        " (" + semuaRekap.length + " total personel)" + suffix;
      document.getElementById("valRekapTampil").textContent = saringRaw.length;
      document.getElementById("valRekapLaki").textContent = jmlLaki;
      document.getElementById("valRekapPerempuan").textContent = jmlPerempuan;
      document.getElementById("valRekapTotal").textContent = semuaRekap.length;
      document.getElementById("infoBarisRekap").textContent = "Baris tampil: " + potongan.length + " dari " + saringRaw.length;

      var masihAda = potongan.length < saringRaw.length;
      document.getElementById("navigasiRekapBawah").style.display = saringRaw.length > BATAS_REKAP_AWAL ? "flex" : "none";
      document.getElementById("btnRekapTambah").style.display = masihAda ? "inline-block" : "none";
      document.getElementById("btnRekapSemua").style.display = masihAda ? "inline-block" : "none";
      document.getElementById("btnRekapRingkas").style.display = potongan.length > BATAS_REKAP_AWAL ? "inline-block" : "none";

      var kolomTampil = kolomRekap.filter(function(k) {
        return !/^(no|no\.)$/i.test(String(k).trim());
      });
      kolomTampil = ["No"].concat(kolomTampil);
      kolomRekapTampilTerakhir = kolomTampil.slice();

      document.getElementById("kepalaTabelRekap").innerHTML = kolomTampil.map(function(k) {
        var ringkas = isKolomRekapRingkas(k);
        var lbl = labelHeaderRekapRingkas(k);
        return "<th title='" + escapeHtml(k) + "'" + (ringkas ? " style='padding:6px 4px;font-size:9.5px;text-align:center;max-width:68px;white-space:normal;line-height:1.15;'" : "") + ">" + escapeHtml(lbl) + "</th>";
      }).join("");
      var html = potongan.map(function(r, p) {
        var nomorUrut = (p + 1);
        var tds = kolomTampil.map(function(k) {
          if (k === "No") return '<td style="text-align:center;font-weight:700;color:var(--muted);">' + (saringRaw.indexOf(r) + 1) + "</td>";
          var gayaRingkas = isKolomRekapRingkas(k) ? " style='padding:5px 4px;text-align:center;max-width:68px;'" : "";
          return '<td class="rekap-editable" data-kolom="' + escapeHtml(k) + '"' + gayaRingkas + ' title="Klik dua kali untuk mengubah nilai">' + formatSelRekap(k, r[k], nomorUrut) + "</td>";
        }).join("");
        return '<tr class="data-row" data-rekap-idx="' + p + '">' + tds + "</tr>";
      }).join("");
      if (!potongan.length) {
        html = "<tr><td colspan='" + Math.max(kolomTampil.length, 1) +
          "' style='text-align:center; padding:18px; color:var(--muted);'>Tidak ada data rekap absensi yang cocok.</td></tr>";
      }
      document.getElementById("isiTabelRekap").innerHTML = html;
    }

    function muatLebihBanyakRekap() { batasRekapTampil += 50; tampilRekap(); }
    function tampilkanSemuaBarisRekap() { batasRekapTampil = hasilRekapTerakhir.length || semuaRekap.length; tampilRekap(); }
    function ringkasKeAwalRekap() { batasRekapTampil = BATAS_REKAP_AWAL; tampilRekap(); }

    function ambilRekapBulanViaGviz(namaBulan) {
      var urlCsv = "https://docs.google.com/spreadsheets/d/" + SPREADSHEET_REKAP_ID +
        "/gviz/tq?tqx=out:csv&sheet=" + encodeURIComponent(namaBulan) + "&t=" + Date.now();
      return fetch(urlCsv, { redirect: "follow" })
        .then(function(res) {
          if (!res.ok) throw new Error("GViz HTTP " + res.status);
          return res.text();
        })
        .then(function(csvText) {
          var cek = (csvText || "").trim().toLowerCase();
          if (!cek || cek.indexOf("<!doctype") === 0 || cek.indexOf("<html") === 0) {
            throw new Error("Sheet bulan '" + namaBulan + "' belum dapat dibaca publik.");
          }
          var matriks = parseCsvBaris(csvText);
          var idxHeader = -1;
          for (var r = 0; r < matriks.length; r++) {
            var low = matriks[r].map(function(c) { return String(c || "").trim().toLowerCase(); });
            var adaNama = low.some(function(c) { return c.indexOf("nama") === 0; });
            var adaId = low.indexOf("nip") !== -1 || low.indexOf("no") !== -1 || low.indexOf("nomor") !== -1;
            if (adaNama && adaId) { idxHeader = r; break; }
          }
          if (idxHeader === -1) return [];

          var pakai = {};
          var headers = matriks[idxHeader].map(function(h) {
            var nama = String(h || "").trim();
            if (!nama) return "";
            pakai[nama] = (pakai[nama] || 0) + 1;
            return pakai[nama] > 1 ? nama + " (" + pakai[nama] + ")" : nama;
          });

          var daftar = [];
          for (var i = idxHeader + 1; i < matriks.length; i++) {
            var row = matriks[i], obj = {};
            for (var c = 0; c < headers.length; c++) {
              if (headers[c]) obj[headers[c]] = String(row[c] == null ? "" : row[c]).trim();
            }
            var nama = rekapNilai(obj, ["nama", "nama pegawai", "nama lengkap (sesuai ktp)", "nama lengkap"]);
            var low = nama.toLowerCase();
            if (!nama || low === "total" || low === "jumlah" || low.indexOf("grand total") === 0) continue;
            daftar.push(obj);
          }
          return daftar;
        });
    }

    function ambilRekapViaGviz() {
      if (bulanRekapAktif) {
        return ambilRekapBulanViaGviz(bulanRekapAktif);
      }
      var urlCsv = "https://docs.google.com/spreadsheets/d/" + SPREADSHEET_REKAP_ID +
        "/gviz/tq?tqx=out:csv&gid=" + GID_REKAP + "&t=" + Date.now();
      return fetch(urlCsv, { redirect: "follow" })
        .then(function(res) {
          if (!res.ok) throw new Error("GViz HTTP " + res.status);
          return res.text();
        })
        .then(function(csvText) {
          var cek = (csvText || "").trim().toLowerCase();
          if (!cek || cek.indexOf("<!doctype") === 0 || cek.indexOf("<html") === 0) {
            throw new Error("Spreadsheet belum dapat dibaca publik.");
          }
          var matriks = parseCsvBaris(csvText);
          var idxHeader = -1;
          for (var r = 0; r < matriks.length; r++) {
            var low = matriks[r].map(function(c) { return String(c || "").trim().toLowerCase(); });
            var adaNama = low.some(function(c) { return c.indexOf("nama") === 0; });
            var adaId = low.indexOf("nip") !== -1 || low.indexOf("no") !== -1 || low.indexOf("nomor") !== -1;
            if (adaNama && adaId) { idxHeader = r; break; }
          }
          if (idxHeader === -1) return [];

          var pakai = {};
          var headers = matriks[idxHeader].map(function(h) {
            var nama = String(h || "").trim();
            if (!nama) return "";
            pakai[nama] = (pakai[nama] || 0) + 1;
            return pakai[nama] > 1 ? nama + " (" + pakai[nama] + ")" : nama;
          });

          var daftar = [];
          for (var i = idxHeader + 1; i < matriks.length; i++) {
            var row = matriks[i], obj = {};
            for (var c = 0; c < headers.length; c++) {
              if (headers[c]) obj[headers[c]] = String(row[c] == null ? "" : row[c]).trim();
            }
            var nama = rekapNilai(obj, ["nama", "nama pegawai", "nama lengkap (sesuai ktp)", "nama lengkap"]);
            var low = nama.toLowerCase();
            if (!nama || low === "total" || low === "jumlah" || low.indexOf("grand total") === 0) continue;
            daftar.push(obj);
          }
          return daftar;
        });
    }

    async function muatRekap(paksaSegar, senyap) {
      var btn = document.getElementById("btnRefreshRekap");
      var keyCacheAktif = bulanRekapAktif ? (CACHE_REKAP_KEY + "_" + bulanRekapAktif.toLowerCase()) : CACHE_REKAP_KEY;
      var adaCache = false;

      if (!paksaSegar) {
        try {
          var rawCache = localStorage.getItem(keyCacheAktif);
          if (rawCache) {
            var parsed = JSON.parse(rawCache);
            if (parsed && Array.isArray(parsed.data) && parsed.data.length) {
              adaCache = true;
              prosesDataRekap(parsed.data, "(dari cache)", parsed.bulan || []);
              if ((Date.now() - (parsed.ts || 0)) < DURASI_CACHE_REKAP_MS) return;
            }
          }
        } catch (e) {}
      }

      var adaSpreadsheet = String(SPREADSHEET_REKAP_ID).indexOf("ISI_") !== 0;
      if (!URL_REKAP && !adaSpreadsheet) {
        document.getElementById("infoRekap").textContent =
          "Sumber data rekap absensi belum diatur. Isi URL_REKAP (Web App) pada kode.";
        prosesDataRekap([], "", []);
        return;
      }

      if (btn) btn.disabled = true;
      if (!adaCache && !senyap) {
        document.getElementById("infoRekap").textContent = bulanRekapAktif
          ? "Memuat data absensi sheet " + bulanRekapAktif + "..."
          : "Memuat data rekap absensi terbaru...";
      }

      var raw = [], bulan = [];
      var sumber = bulanRekapAktif ? "(sheet " + bulanRekapAktif + ")" : "(data terbaru)";
      var pesanError = "";

      if (adaSpreadsheet) {
        try {
          raw = await ambilRekapViaGviz();
          sumber = bulanRekapAktif ? "(sheet " + bulanRekapAktif + ")" : "(via spreadsheet)";
        } catch (e) { raw = []; pesanError = String(e && e.message ? e.message : e); }
      }

      if (!raw.length && URL_REKAP) {
        try {
          var urlGas = URL_REKAP;
          if (bulanRekapAktif) {
            var sep = urlGas.indexOf("?") === -1 ? "?" : "&";
            urlGas = urlGas + sep + "sheet=" + encodeURIComponent(bulanRekapAktif) + "&bulan=" + encodeURIComponent(bulanRekapAktif);
          }
          var res = await fetchDenganBatasWaktu(urlGas, 5000);
          if (res.ok) {
            var json = await res.json();
            if (json && json.status !== "error") {
              raw = Array.isArray(json) ? json : (Array.isArray(json && json.data) ? json.data : []);
              bulan = Array.isArray(json && json.rekapBulan) ? json.rekapBulan : [];
            }
          }
        } catch (e) { raw = []; bulan = []; pesanError = String(e && e.message ? e.message : e); }
      }

      if (raw.length) {
        try { localStorage.setItem(keyCacheAktif, JSON.stringify({ ts: Date.now(), data: raw, bulan: bulan })); } catch (e) {}
        prosesDataRekap(raw, sumber, bulan);
      } else if (!adaCache && !semuaRekap.length) {
        prosesDataRekap([], "", []);
        document.getElementById("infoRekap").textContent =
          (bulanRekapAktif ? "Data sheet " + bulanRekapAktif + " belum terbaca" : "Data rekap absensi belum terbaca") +
          (pesanError ? " (" + pesanError + ")" : "") +
          ". Pastikan nama sheet bulan (" + (bulanRekapAktif || "Januari") + ") tersedia dan dapat diakses publik.";
      }
      if (btn) btn.disabled = false;
    }

    document.getElementById("isiTabelRekap").addEventListener("dblclick", async function(e) {
      var td = e.target.closest("td.rekap-editable[data-kolom]");
      var tr = e.target.closest("tr.data-row[data-rekap-idx]");
      if (!td || !tr) return;
      e.preventDefault();
      e.stopPropagation();

      if (!URL_REKAP) {
        alert("URL Web App Google Apps Script belum diatur.");
        return;
      }

      var idx = parseInt(tr.getAttribute("data-rekap-idx"), 10);
      var row = barisRekapTampilTerakhir[idx];
      if (!row) return;

      var nip = rekapNilai(row, ["nip"]);
      var kolom = td.getAttribute("data-kolom");
      if (!nip || !kolom || kolom.toLowerCase() === "no") {
        alert("NIP atau nama kolom tidak valid. Perubahan tidak dapat disimpan.");
        return;
      }

      var indeksSumber = semuaRekap.findIndex(function(x) {
        return rekapNilai(x, ["nip"]) === nip;
      });
      if (indeksSumber === -1 || !Object.prototype.hasOwnProperty.call(semuaRekap[indeksSumber], kolom)) {
        alert("Kolom " + kolom + " merupakan kolom turunan/tampilan dan tidak tersedia untuk diperbarui langsung di Google Sheets.");
        return;
      }

      var nilaiLama = row[kolom] == null ? "" : String(row[kolom]);
      var nilaiBaru = window.prompt("Ubah " + kolom + " untuk " +
        (rekapNilai(row, ["nama", "nama pegawai", "nama lengkap"]) || nip), nilaiLama);
      if (nilaiBaru === null || nilaiBaru === nilaiLama) return;

      td.style.opacity = "0.55";
      td.title = "Sedang menyimpan...";
      try {
        var payloadSimpan = { nip: nip, kolom: kolom, nilai: nilaiBaru };
        if (bulanRekapAktif) {
          payloadSimpan.sheet = bulanRekapAktif;
          payloadSimpan.bulan = bulanRekapAktif;
        }
        var response = await fetch(URL_REKAP, {
          method: "POST",
          redirect: "follow",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payloadSimpan)
        });
        var hasil = await response.json();
        if (!hasil || hasil.status !== "ok") {
          throw new Error(hasil && hasil.error ? hasil.error : "Google Apps Script tidak mengonfirmasi penyimpanan.");
        }

        row[kolom] = nilaiBaru;
        semuaRekap[indeksSumber][kolom] = nilaiBaru;

        try {
          var keyCacheSimpan = bulanRekapAktif ? (CACHE_REKAP_KEY + "_" + bulanRekapAktif.toLowerCase()) : CACHE_REKAP_KEY;
          localStorage.setItem(keyCacheSimpan, JSON.stringify({
            ts: Date.now(), data: semuaRekap, bulan: bulanRekap
          }));
        } catch (cacheError) {}

        tampilRekap("• berhasil disimpan ke Google Sheets");
      } catch (err) {
        alert("Gagal menyimpan perubahan ke Google Sheets.\n" +
          String(err && err.message ? err.message : err) +
          "\n\nPeriksa deployment Web App dan izin aksesnya.");
        td.style.opacity = "";
        td.title = "Klik dua kali untuk mengubah nilai";
      }
    });

    document.getElementById("isiTabelRekap").addEventListener("click", function(e) {
      var tr = e.target.closest("tr.data-row[data-rekap-idx]");
      if (!tr) return;
      var r = barisRekapDitampilkan[parseInt(tr.getAttribute("data-rekap-idx"), 10)];
      if (!r) return;
      dataModalAktif = null;
      document.getElementById("modalJudul").textContent =
        rekapNilai(r, ["nama", "nama pegawai", "nama lengkap (sesuai ktp)", "nama lengkap"]) || "Detail Rekap Absensi";
      document.getElementById("detailIsi").innerHTML = kolomRekap.map(function(k) {
        return "<p style='margin:6px 0;'><b>" + escapeHtml(k) + ":</b> " + escapeHtml(r[k] || "-") + "</p>";
      }).join("");
      document.getElementById("modalAksiPersonel").style.display = "none";
      document.getElementById("modalAksiUmum").style.display = "flex";
      document.getElementById("modal").classList.add("aktif");
    });

    document.getElementById("cariRekap").addEventListener("input", function() {
      batasRekapTampil = BATAS_REKAP_AWAL;
      clearTimeout(timerKetikRekap);
      timerKetikRekap = setTimeout(tampilRekap, 120);
    });
    document.getElementById("filterDivisiRekap").addEventListener("change", function(e) { pilihDivisiRekap(e.target.value); });
    document.getElementById("filterStatusRekap").addEventListener("change", function() {
      batasRekapTampil = BATAS_REKAP_AWAL;
      tampilRekap();
    });

    var prosesDataArraySebelumRekap = prosesDataArray;
    prosesDataArray = function(raw, label) {
      prosesDataArraySebelumRekap(raw, label);
      if (semuaRekap.length) { bangunIndeksRekap(); tampilRekap(); }
    };

    var INTERVAL_AUTO_REFRESH_MS = 5 * 60 * 1000;
    var terakhirRefreshOtomatis = 0;
    var timerIntervalRefresh = null;
    var sedangAutoRefresh = false;

    function tampilkanCacheLangsung() {
      try { bacaCache(); } catch (e) {}
      try {
        var r = JSON.parse(localStorage.getItem(CACHE_REKAP_KEY) || "null");
        if (r && Array.isArray(r.data) && r.data.length) prosesDataRekap(r.data, "(dari cache)", r.bulan || []);
      } catch (e) {}
      try {
        var p = JSON.parse(localStorage.getItem(CACHE_PELANGGARAN_KEY) || "null");
        if (p && Array.isArray(p.data) && p.data.length) prosesDataPelanggaran(p.data, "(dari cache)");
      } catch (e) {}
      try {
        var s = JSON.parse(localStorage.getItem(CACHE_SIK_KEY) || "null");
        if (s && Array.isArray(s.data) && s.data.length) terapkanDataSik(s.data, s.nextKode || "");
      } catch (e) {}
      try { terapkanCacheJumlahGudang(); } catch (e) {}
    }

    async function refreshSemuaDataSenyap() {
      if (sedangAutoRefresh) return;
      sedangAutoRefresh = true;
      try {
        await Promise.allSettled([
          muat(true, true),
          muatRekap(true, true),
          muatPelanggaran(true, true),
          loadSikData(true, true),
          muatJumlahGudang(true)
        ]);
        terakhirRefreshOtomatis = Date.now();
      } finally {
        sedangAutoRefresh = false;
      }
    }

    function sudahLogin() {
      return localStorage.getItem(KEY_LOGIN) === "ya";
    }

    function mulaiAutoRefresh() {
      if (!sudahLogin()) return;
      if (!timerIntervalRefresh) {
        timerIntervalRefresh = setInterval(function() {
          if (!document.hidden && sudahLogin()) refreshSemuaDataSenyap();
        }, INTERVAL_AUTO_REFRESH_MS);
        document.addEventListener("visibilitychange", function() {
          if (!document.hidden && sudahLogin() &&
              Date.now() - terakhirRefreshOtomatis > INTERVAL_AUTO_REFRESH_MS) {
            refreshSemuaDataSenyap();
          }
        });
      }
      if (Date.now() - terakhirRefreshOtomatis > 15000) refreshSemuaDataSenyap();
    }

    if (!MODE_VENDOR_SIK) {
      tampilkanCacheLangsung();
      refreshSemuaDataSenyap();
      mulaiAutoRefresh();
      if (localStorage.getItem(KEY_LOGIN) === "ya") muatJumlahGudang(true);
    }

    var URL_TULIS = "https://script.google.com/macros/s/AKfycbwPU3rIYPomSGXLFASAlBlSdj3ns-HIJ-Q86nTt8V_7lADXoucCBuOhl6qwIcUgbxBM/exec";
    var TOKEN_TULIS = "RAHASIA_BM_KPDJP_2026";

    var formAktif = null;

    function tulisSiap() {
      if (!URL_TULIS || URL_TULIS.indexOf("ISI_URL_") === 0) {
        alert("Fitur input belum aktif.\nDeploy Code_Tulis.gs sebagai Web App, lalu isi URL_TULIS dan TOKEN_TULIS di kode HTML.");
        return false;
      }
      return true;
    }

    async function kirimTulis(payload) {
      payload.token = TOKEN_TULIS;
      var res;
      try {
        res = await fetch(URL_TULIS, {
          method: "POST",
          redirect: "follow",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload)
        });
      } catch (e) {
        throw new Error("Tidak bisa terhubung ke Web App. Pastikan deployment 'Who has access' = Anyone (bukan 'Anyone with Google account').");
      }
      var teks = await res.text();
      var j;
      try { j = JSON.parse(teks); }
      catch (e) {
        throw new Error("Respons server bukan JSON. Biasanya Web App belum diotorisasi / belum di-deploy ulang versi terbaru.");
      }
      if (!j || j.status !== "ok") throw new Error(j && j.error ? j.error : "Server tidak mengonfirmasi penyimpanan.");
      return j;
    }

    function setStatusForm(teks, kelas) {
      var el = document.getElementById("formStatus");
      el.textContent = teks || "";
      el.className = "fm-status" + (kelas ? " " + kelas : "");
    }

    function bukaForm(judul, fields, awal, simpan) {
      formAktif = { fields: fields, awal: awal || {}, simpan: simpan };
      document.getElementById("formJudul").textContent = judul;
      var box = document.getElementById("formIsi");
      box.innerHTML = "";
      fields.forEach(function(f, i) {
        var lab = document.createElement("label");
        lab.appendChild(document.createTextNode(f.label + (f.wajib ? " *" : "")));
        var inp = document.createElement("input");
        inp.id = "fm_" + i;
        inp.type = f.tipe || "text";
        if (f.list) inp.setAttribute("list", f.list);
        if (f.readonly) inp.readOnly = true;
        if (f.step) inp.step = f.step;
        inp.value = (awal && awal[f.k] != null && awal[f.k] !== "-") ? String(awal[f.k]) : "";
        if (f.onInput) inp.addEventListener("input", function() { f.onInput(inp.value); });
        lab.appendChild(inp);
        box.appendChild(lab);
      });
      setStatusForm("");
      document.getElementById("btnFormSimpan").disabled = false;
      document.getElementById("modal").classList.remove("aktif");
      document.getElementById("modalForm").classList.add("aktif");
    }

    function tutupForm() {
      document.getElementById("modalForm").classList.remove("aktif");
      formAktif = null;
    }

    function setNilaiForm(kunci, nilai) {
      if (!formAktif) return;
      for (var i = 0; i < formAktif.fields.length; i++) {
        if (formAktif.fields[i].k === kunci) document.getElementById("fm_" + i).value = nilai == null ? "" : nilai;
      }
    }

    function ambilNilaiForm() {
      var out = {};
      formAktif.fields.forEach(function(f, i) { out[f.k] = document.getElementById("fm_" + i).value.trim(); });
      return out;
    }

    async function simpanForm() {
      if (!formAktif) return;
      var nilai = ambilNilaiForm();
      for (var i = 0; i < formAktif.fields.length; i++) {
        var f = formAktif.fields[i];
        if (f.wajib && !nilai[f.k]) { setStatusForm(f.label + " wajib diisi.", "err"); return; }
      }
      var btn = document.getElementById("btnFormSimpan");
      btn.disabled = true;
      setStatusForm("Menyimpan ke Google Sheet...");
      try {
        await formAktif.simpan(nilai);
        setStatusForm("Berhasil disimpan.", "ok");
        setTimeout(tutupForm, 700);
      } catch (err) {
        setStatusForm("Gagal menyimpan: " + (err && err.message ? err.message : err), "err");
        btn.disabled = false;
      }
    }

    function bukaFormPersonel(row) {
      if (!tulisSiap()) return;
      var edit = !!row;
      var awal = row ? Object.assign({}, row) : {};
      var dlDiv = document.getElementById("dlDivisi");
      dlDiv.innerHTML = URUTAN_DIVISI.map(function(d) { return '<option value="' + escapeHtml(d) + '">'; }).join("");

      var fields = KOLOM_UTAMA.filter(function(k) { return k !== "Nomor" && k !== "Usia"; }).map(function(k) {
        var f = { k: k, label: k };
        if (k === "NIP") { f.wajib = true; if (edit) f.readonly = true; }
        if (k === "Nama Lengkap (Sesuai KTP)") f.wajib = true;
        if (k === "Divisi") f.list = "dlDivisi";
        if (k === "Jenis Kelamin") f.list = "dlGender";
        if (k === "Status") f.list = "dlStatus";
        return f;
      });

      bukaForm(edit ? "Edit Data Personel" : "Tambah Personel", fields, awal, async function(nilai) {
        var data = {};
        fields.forEach(function(f) {
          var lama = awal[f.k] == null || awal[f.k] === "-" ? "" : String(awal[f.k]).trim();
          if (edit) { if (nilai[f.k] !== lama) data[f.k] = nilai[f.k]; }
          else if (nilai[f.k] !== "") data[f.k] = nilai[f.k];
        });
        if (edit && !Object.keys(data).length) throw new Error("Tidak ada perubahan.");
        await kirimTulis({ action: "personel_simpan", mode: edit ? "edit" : "tambah", nip: nilai["NIP"], data: data });
        setTimeout(function() { refreshSemuaDataSenyap(); }, 800);
      });
    }

    function bukaFormPelanggaran() {
      if (!tulisSiap()) return;

      document.getElementById("dlNip").innerHTML = semuaData.map(function(r) {
        var nama = r["Nama Lengkap (Sesuai KTP)"] || r.Nama || "";
        return '<option value="' + escapeHtml(getNip(r)) + '">' + escapeHtml(nama) + "</option>";
      }).join("");

      var kodeInfo = {};
      (semuaPelanggaran || []).forEach(function(r) {
        var kd = r["Kode Pelanggaran"];
        if (kd && kd !== "-" && !kodeInfo[kd]) kodeInfo[kd] = { jenis: r["Jenis Pelanggaran"], poin: r["Poin Pelanggaran"] };
      });
      document.getElementById("dlKode").innerHTML = Object.keys(kodeInfo).map(function(kd) {
        return '<option value="' + escapeHtml(kd) + '">' + escapeHtml(kodeInfo[kd].jenis || "") + "</option>";
      }).join("");

      var hari = new Date();
      var iso = hari.getFullYear() + "-" + String(hari.getMonth() + 1).padStart(2, "0") + "-" + String(hari.getDate()).padStart(2, "0");

      var fields = [
        { k: "NIP", label: "NIP", wajib: true, list: "dlNip", onInput: function(v) {
            var r = semuaData.find(function(x) { return getNip(x) === v.trim(); });
            setNilaiForm("Nama", r ? (r["Nama Lengkap (Sesuai KTP)"] || r.Nama || "") : "");
            setNilaiForm("Jabatan", r ? (r.Jabatan || "") : "");
            setNilaiForm("Divisi", r ? (r.Divisi || r._divTerdeteksi || "") : "");
        } },
        { k: "Nama", label: "Nama (otomatis dari NIP)", readonly: true, wajib: true },
        { k: "Jabatan", label: "Jabatan", readonly: true },
        { k: "Divisi", label: "Divisi", readonly: true },
        { k: "Tanggal Pelanggaran", label: "Tanggal Pelanggaran", tipe: "date", wajib: true },
        { k: "Kode Pelanggaran", label: "Kode Pelanggaran", list: "dlKode", onInput: function(v) {
            var inf = kodeInfo[v.trim()];
            if (inf) { setNilaiForm("Jenis Pelanggaran", inf.jenis || ""); setNilaiForm("Poin Pelanggaran", inf.poin || ""); }
        } },
        { k: "Jenis Pelanggaran", label: "Jenis Pelanggaran", wajib: true },
        { k: "Poin Pelanggaran", label: "Poin Pelanggaran", tipe: "number", step: "any", wajib: true },
        { k: "Keterangan", label: "Keterangan" }
      ];

      bukaForm("Tambah Poin Pelanggaran", fields, { "Tanggal Pelanggaran": iso }, async function(nilai) {
        var data = {};
        Object.keys(nilai).forEach(function(k) { if (nilai[k] !== "") data[k] = nilai[k]; });
        await kirimTulis({ action: "pelanggaran_tambah", data: data });
        setTimeout(function() { muatPelanggaran(true, true); }, 1500);
      });
    }

    var GID_DAFTAR_KODE = "958116419";
    var PETA_KODE = null;

    function normJenisKode(s) {
      return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    }

    async function muatPetaKode() {
      if (PETA_KODE) return PETA_KODE;
      try {
        var url = "https://docs.google.com/spreadsheets/d/" + SPREADSHEET_PELANGGARAN_ID +
          "/gviz/tq?tqx=out:csv&gid=" + GID_DAFTAR_KODE + "&t=" + Date.now();
        var r = await fetch(url, { redirect: "follow" });
        var csv = await r.text();
        if (!csv || csv.trim().indexOf("<!DOCTYPE") === 0 || csv.trim().indexOf("<html") === 0) return {};
        var m = parseCsvBaris(csv);
        var peta = {};
        for (var i = 0; i < m.length; i++) {
          var row = m[i] || [];
          var c0 = String(row[0] || "").trim();
          var c1 = String(row[1] || "").trim();
          var c2 = String(row[2] || "").trim();
          if (/^kp[-_ ]?\d+/i.test(c0) && c1) {
            peta[normJenisKode(c1)] = { kode: c0, poin: c2 };
          } else if (/^kp[-_ ]?\d+/i.test(c1) && c0) {
            peta[normJenisKode(c0)] = { kode: c1, poin: c2 };
          }
        }
        PETA_KODE = peta;
      } catch (e) {
        PETA_KODE = {};
      }
      return PETA_KODE;
    }

    function cariKodeOtomatis(jenis, peta) {
      var k = normJenisKode(jenis);
      if (!k || !peta) return null;
      if (peta[k]) return peta[k];
      var keys = Object.keys(peta);
      for (var i = 0; i < keys.length; i++) {
        if (keys[i].indexOf(k) !== -1 || k.indexOf(keys[i]) !== -1) return peta[keys[i]];
      }
      return null;
    }

    var bukaFormPelanggaranAsli = bukaFormPelanggaran;
    bukaFormPelanggaran = async function() {
      var peta = await muatPetaKode();
      bukaFormPelanggaranAsli();
      if (!formAktif) return;

      var idxKode = -1, idxJenis = -1, idxPoin = -1;
      formAktif.fields.forEach(function(f, i) {
        if (f.k === "Kode Pelanggaran") idxKode = i;
        if (f.k === "Jenis Pelanggaran") idxJenis = i;
        if (f.k === "Poin Pelanggaran") idxPoin = i;
      });
      if (idxKode === -1 || idxJenis === -1) return;

      var inpKode = document.getElementById("fm_" + idxKode);
      var inpJenis = document.getElementById("fm_" + idxJenis);
      var inpPoin = idxPoin !== -1 ? document.getElementById("fm_" + idxPoin) : null;

      var listJenis = Object.keys(peta).map(function(k) { return peta[k].kode + " - " + k; });
      if (listJenis.length && !document.getElementById("dlJenisPel")) {
        var dl = document.createElement("datalist");
        dl.id = "dlJenisPel";
        dl.innerHTML = Object.keys(peta).map(function(k) {
          return '<option value="' + escapeHtml(k) + '">' + escapeHtml(peta[k].kode + " (" + (peta[k].poin || 0) + " poin)") + "</option>";
        }).join("");
        document.body.appendChild(dl);
      }
      if (document.getElementById("dlJenisPel")) inpJenis.setAttribute("list", "dlJenisPel");

      inpJenis.addEventListener("input", function() {
        var cocok = cariKodeOtomatis(inpJenis.value, peta);
        if (cocok) {
          inpKode.value = cocok.kode;
          if (inpPoin && cocok.poin) inpPoin.value = cocok.poin;
        }
      });

      var simpanAsli = formAktif.simpan;
      formAktif.simpan = async function(nilai) {
        if (!nilai["Kode Pelanggaran"]) {
          var cocok = cariKodeOtomatis(nilai["Jenis Pelanggaran"], peta);
          if (cocok) nilai["Kode Pelanggaran"] = cocok.kode;
        }
        return simpanAsli(nilai);
      };
    };