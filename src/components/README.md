# Componentes da experiência / Experience components

## Português (Brasil)
Contém componentes React que compõem a experiência infantil e a área dos responsáveis, incluindo autenticação, visualizações de rotina, missões, recompensas, mascote Lumi e modais auxiliares.

Mantenha separados os estados e permissões do modo criança e do responsável. A interface deve refletir as decisões do backend, mas nunca substituir autorização no servidor. Não exponha informações de outro perfil ou família por estado compartilhado, props ou cache.

## English
Contains React components composing the child experience and guardian area, including authentication, routine views, missions, rewards, the Lumi mascot, and supporting modals.

Keep child-mode and guardian-mode states and permissions separate. The UI should reflect backend decisions but must never replace server-side authorization. Do not expose another profile's or family's information through shared state, props, or caches.
