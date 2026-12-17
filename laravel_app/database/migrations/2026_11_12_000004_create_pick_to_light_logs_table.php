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
        Schema::create('pick_to_light_logs', function (Blueprint $table) {
            $table->id();
            $table->string('tx_code')->nullable()->index();
            $table->string('stock_code')->nullable()->index();
            $table->string('binloc')->nullable();
            $table->integer('lamp_number');
            $table->integer('gpio_pin');
            $table->integer('buzzer_pin');
            $table->string('status')->default('ACTIVE');
            $table->string('triggered_by')->default('LARAVEL_API');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('pick_to_light_logs');
    }
};

