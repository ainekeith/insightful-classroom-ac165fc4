import { MainLayout } from '@/components/layout/MainLayout';
import { InstitutionSettings } from '@/components/settings/InstitutionSettings';
import { PrivacyPreferences } from '@/components/settings/PrivacyPreferences';
export default function Settings(){return <MainLayout><h1 className="mb-6 text-3xl font-semibold">Settings</h1><div className="space-y-5"><InstitutionSettings/><PrivacyPreferences/></div></MainLayout>;}
