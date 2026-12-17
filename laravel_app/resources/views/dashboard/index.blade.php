@extends('layouts.app')

@section('title', 'Sistem Monitoring Pengeluaran Material Emergency · UP Paiton')

@section('content')
  <!-- TAB 1: Formulir Pengambilan + Kartu Stock Code -->
  @include('partials.tab_catalog')

  <!-- TAB 2: Dashboard -->
  @include('partials.tab_visualisasi')

  <!-- TAB 3, 4, 5: Pengeluaran Tanpa IR, Administrasi IR, Riwayat Pengeluaran -->
  @include('partials.tab_history')

  <!-- TAB 6 & 7: Rak Maket & Manajemen Akun -->
  @include('partials.tab_users')
@endsection
