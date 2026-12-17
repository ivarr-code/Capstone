<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class WarehouseUser extends Model
{
    use HasFactory;

    protected $table = 'warehouse_users';

    protected $fillable = [
        'nama',
        'username',
        'password',
        'nip',
        'role',
        'bidang',
        'unit',
        'wa',
        'is_active'
    ];

    protected $casts = [
        'is_active' => 'boolean'
    ];
}
