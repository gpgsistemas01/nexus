// Equivalente a nexus_client_name_key en PostgreSQL.
export const normalizeClientName = (value = '') => value
    .normalize('NFD')
    .replace(/[nN]\u0303/g, 'ñ')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/gu, ' ')
    .trim();
