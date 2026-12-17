<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('transactions', function (Blueprint $table) {
            if (!Schema::hasColumn('transactions', 'ir_number')) {
                $table->string('ir_number')->nullable()->after('status');
            }
            if (!Schema::hasColumn('transactions', 'ir_date')) {
                $table->string('ir_date')->nullable()->after('ir_number');
            }
            if (!Schema::hasColumn('transactions', 'bon_number')) {
                $table->string('bon_number')->nullable()->after('ir_date');
            }
            if (!Schema::hasColumn('transactions', 'recorded_by')) {
                $table->string('recorded_by')->nullable()->after('helper_name');
            }
            if (!Schema::hasColumn('transactions', 'status_history')) {
                $table->longText('status_history')->nullable()->after('bon_number');
            }
        });

        Schema::table('warehouse_users', function (Blueprint $table) {
            if (!Schema::hasColumn('warehouse_users', 'username')) {
                $table->string('username')->nullable()->index()->after('nama');
            }
            if (!Schema::hasColumn('warehouse_users', 'password')) {
                $table->string('password')->nullable()->after('username');
            }
            if (!Schema::hasColumn('warehouse_users', 'is_active')) {
                $table->boolean('is_active')->default(true)->after('wa');
            }
        });
    }

    public function down(): void
    {
        Schema::table('transactions', function (Blueprint $table) {
            $cols = array_filter(['ir_number', 'ir_date', 'bon_number', 'recorded_by', 'status_history'], fn($c) => Schema::hasColumn('transactions', $c));
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('warehouse_users', function (Blueprint $table) {
            $cols = array_filter(['username', 'password', 'is_active'], fn($c) => Schema::hasColumn('warehouse_users', $c));
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
