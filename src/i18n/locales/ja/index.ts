// Bu dilin bütün bölümleri tek parça olarak yüklenir (src/i18n/index.ts).
const modules = import.meta.glob<Record<string, string>>(['./*.ts', '!./index.ts'], { eager: true, import: 'default' });
export default modules;
