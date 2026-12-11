describe('sanitize_traffic_sign', function()
  local sanitize_traffic_sign = require('topics.helper.sanitize_traffic_sign')

  -- Cleanup
  it('renames `no` to `none`', function()
    assert.are.same(sanitize_traffic_sign('no'), 'none')
  end)

  it('renames `DE:SPACE` to `DE:`', function()
    assert.are.same(sanitize_traffic_sign('DE: 123'), 'DE:123')
  end)

  it('renames `DE234` to `DE:234`', function()
    assert.are.same(sanitize_traffic_sign('DE234'), 'DE:234')
  end)

  it('renames `DE1010` to `DE:1010`', function()
    assert.are.same(sanitize_traffic_sign('DE1010'), 'DE:1010')
  end)

  it('renames `D:234` to `DE:234`', function()
    assert.are.same(sanitize_traffic_sign('D:234'), 'DE:234')
  end)

  it('renames `de:234` to `DE:234`', function()
    assert.are.same(sanitize_traffic_sign('de:234'), 'DE:234')
  end)

  it('renames `234` to `DE:234`', function()
    assert.are.same(sanitize_traffic_sign('234'), 'DE:234')
  end)

  it('renames `1010` to `DE:1010`', function()
    assert.are.same(sanitize_traffic_sign('1010'), 'DE:1010')
  end)

  it('renames `DE.234` to `DE:234`', function()
    assert.are.same(sanitize_traffic_sign('DE.234'), 'DE:234')
  end)

  it('cleans spaces `DE:123, 1010; 234` to `DE:123,1010;234`', function()
    assert.are.same(sanitize_traffic_sign('DE:123, 1010; 234'), 'DE:123,1010;234')
  end)

  it('removes empty signs `DE:244.1;,1020-30` to `DE:244.1,1020-30`', function()
    assert.are.same(sanitize_traffic_sign('DE:244.1;,1020-30'), 'DE:244.1,1020-30')
  end)

  it('removes empty signs `DE:240;;DE:250,` to `DE:240;250`', function()
    assert.are.same(sanitize_traffic_sign('DE:240;;DE:250,'), 'DE:240;250')
  end)

  it('removes empty signs after cleaning spaces `DE:240; ,1022-10` to `DE:240,1022-10`', function()
    assert.are.same(sanitize_traffic_sign('DE:240; ,1022-10'), 'DE:240,1022-10')
  end)

  it('attaches supplementary signs `DE:244.1;1020-30` to `DE:244.1,1020-30`', function()
    assert.are.same(sanitize_traffic_sign('DE:244.1;1020-30'), 'DE:244.1,1020-30')
  end)

  it('attaches supplementary signs `DE:260;DE:1020-30;DE:1026-36` to `DE:260,1020-30,1026-36`', function()
    assert.are.same(sanitize_traffic_sign('DE:260;DE:1020-30;DE:1026-36'), 'DE:260,1020-30,1026-36')
  end)

  it('keeps several main signs and writes the prefix once `DE:274[30];DE:276` to `DE:274[30];276`', function()
    assert.are.same(sanitize_traffic_sign('DE:274[30];DE:276'), 'DE:274[30];276')
  end)

  it('keeps numbers that only start like a supplementary sign `DE:250;DE:10000` to `DE:250;10000`', function()
    assert.are.same(sanitize_traffic_sign('DE:250;DE:10000'), 'DE:250;10000')
  end)

  it('writes the prefix once `DE:239;DE:240,DE:1020-30` to `DE:239;240,1020-30`', function()
    assert.are.same(sanitize_traffic_sign('DE:239;DE:240,DE:1020-30'), 'DE:239;240,1020-30')
  end)

  it('writes the prefix once after fixing it `DE.239;DE:240` to `DE:239;240`', function()
    assert.are.same(sanitize_traffic_sign('DE.239;DE:240'), 'DE:239;240')
  end)

  -- Allow
  it('allows `DE:234`', function()
    assert.are.same(sanitize_traffic_sign('DE:234'), 'DE:234')
  end)

  it('allows `DE:1010`', function()
    assert.are.same(sanitize_traffic_sign('DE:1010'), 'DE:1010')
  end)

  it('allows `none` as value', function()
    assert.are.same(sanitize_traffic_sign('none'), 'none')
  end)

  it('handles nil', function()
    assert.are.same(sanitize_traffic_sign(nil), nil)
  end)

  it('handles descriptive German traffic signs with forward slash', function()
    assert.are.same(sanitize_traffic_sign('Rad/Fuß: Fußgänger haben Vorrang.'), 'Rad/Fuß: Fußgänger haben Vorrang.')
  end)
end)
