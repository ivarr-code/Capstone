<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('transactions', function (Blueprint $table) {
            $table->id();
            $table->string('tx_code')->unique()->index();
            $table->string('stock_code')->index();
            $table->string('nama_material');
            $table->integer('qty')->default(1);
            $table->string('satuan')->nullable();
            $table->string('binloc')->nullable();
            $table->string('bidang')->nullable();
            $table->string('user_name');
            $table->string('helper_name')->nullable();
            $table->string('keperluan')->nullable();
            $table->longText('user_signature')->nullable();
            $table->longText('helper_signature')->nullable();
            $table->string('status')->default('Belum Terbit');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('transactions');
    }
};

