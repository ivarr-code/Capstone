<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PickToLightLog extends Model
{
    use HasFactory;

    protected $table = 'pick_to_light_logs';

    protected $fillable = [
        'tx_code',
        'stock_code',
        'binloc',
        'lamp_number',
        'gpio_pin',
        'buzzer_pin',
        'status',
        'triggered_by'
    ];
}

