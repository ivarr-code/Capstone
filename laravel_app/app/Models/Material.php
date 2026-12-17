<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Material extends Model
{
    use HasFactory;

    protected $table = 'materials';

    protected $fillable = [
        'stock_code',
        'nama_material',
        'soh',
        'satuan',
        'binloc',
        'bidang',
        'kondisi'
    ];

    public function transactions()
    {
        return $this->hasMany(Transaction::class, 'stock_code', 'stock_code');
    }
}

