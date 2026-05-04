-- Enable pgcrypto for UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create UUIDv7 generation function
CREATE OR REPLACE FUNCTION uuid_generate_v7()
RETURNS UUID
AS $$
DECLARE
    unix_ts BYTEA;
    random_bytes BYTEA;
    uuid_bytes BYTEA;
BEGIN
    unix_ts = E'\\x00000000'::bytea || substring(int8send(floor(extract(epoch from now()))::bigint) from 2);
    random_bytes = gen_random_bytes(10);
    uuid_bytes = unix_ts || random_bytes;
    uuid_bytes = set_byte(uuid_bytes, 6, (get_byte(uuid_bytes, 6) & 0x0F) | 0x70);
    uuid_bytes = set_byte(uuid_bytes, 8, (get_byte(uuid_bytes, 8) & 0x3F) | 0x80);
    RETURN encode(uuid_bytes, 'hex')::UUID;
END;
$$ LANGUAGE plpgsql STRICT IMMUTABLE;
