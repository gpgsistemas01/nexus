BEGIN;

CREATE SEQUENCE material_internal_sku_seq;
CREATE SEQUENCE supplier_material_internal_sku_seq;

CREATE FUNCTION nexus_inventory_sku(prefix text, serial_number bigint)
RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
RETURN prefix || lpad(serial_number::text, greatest(6, length(serial_number::text)), '0');

-- El valor por defecto volátil asigna un consecutivo a las filas existentes
-- y a las futuras, incluidos los INSERT por lote y las altas desde compras.
ALTER TABLE "Material"
  ADD COLUMN "internalSku" varchar(32) NOT NULL
  DEFAULT nexus_inventory_sku('NX-ART-', nextval('material_internal_sku_seq'));

ALTER TABLE "SupplierMaterial"
  ADD COLUMN "internalSku" varchar(32) NOT NULL
  DEFAULT nexus_inventory_sku('NX-INV-', nextval('supplier_material_internal_sku_seq'));

ALTER SEQUENCE material_internal_sku_seq OWNED BY "Material"."internalSku";
ALTER SEQUENCE supplier_material_internal_sku_seq OWNED BY "SupplierMaterial"."internalSku";

CREATE UNIQUE INDEX "Material_internalSku_key" ON "Material" ("internalSku");
CREATE UNIQUE INDEX "SupplierMaterial_internalSku_key" ON "SupplierMaterial" ("internalSku");

COMMIT;
