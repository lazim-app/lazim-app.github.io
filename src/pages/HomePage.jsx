import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { listProjects } from '../services/projectsService';
import { listProposals } from '../services/proposalsService';
import CustomerHomeView from '../components/home/CustomerHomeView';
import ProviderHomeView from '../components/home/ProviderHomeView';

export default function HomePage() {
  const { user, loading: authLoading } = useAuth();
  const [projects, setProjects] = useState([]);
  const [proposals, setProposals] = useState([]);

  useEffect(() => {
    const loadAll = () => {
      const isDemoSessionUser = !authLoading && typeof user?.id === 'string' && user.id.startsWith('demo-');
      const listOpts = isDemoSessionUser ? { user, demo: true } : {};
      Promise.all([listProjects(listOpts), listProposals(null, listOpts)]).then(([pRes, prRes]) => {
        setProjects(pRes.data || []);
        setProposals(prRes.data || []);
      });
    };
    loadAll();
    window.addEventListener('lazim-cloud-sync', loadAll);
    return () => window.removeEventListener('lazim-cloud-sync', loadAll);
  }, [user, authLoading]);

  if (user?.role === 'provider' || user?.role === 'architect' || user?.role === 'seller') {
    return <ProviderHomeView user={user} projects={projects} proposals={proposals} />;
  }
  return <CustomerHomeView user={user} projects={projects} proposals={proposals} />;
}
