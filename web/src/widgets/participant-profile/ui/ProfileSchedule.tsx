'use client';

import { Tabs } from '@heroui/react';
import { useState } from 'react';
import type { IProfileScheduleMode } from '../model/schedule';
import { ProfileScheduleList } from './ProfileScheduleList';

/** Показывает личное расписание с отдельными вкладками участия и организации встреч. */
export const ProfileSchedule = () => {
  const [mode, setMode] = useState<IProfileScheduleMode>('participating');

  return (
    <section className="sl-panel sl-profile-wide min-w-0">
      <h2 className="mb-5 text-lg font-semibold">Моё расписание</h2>
      <Tabs
        selectedKey={mode}
        onSelectionChange={(key) => {
          if (key === 'participating' || key === 'organizing') setMode(key);
        }}
      >
        <Tabs.ListContainer>
          <Tabs.List aria-label="Моё расписание">
            <Tabs.Tab id="participating" className="min-h-11">
              Участвую
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="organizing" className="min-h-11">
              Организую
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>
        <Tabs.Panel id="participating" className="pt-5">
          {mode === 'participating' && <ProfileScheduleList mode="participating" />}
        </Tabs.Panel>
        <Tabs.Panel id="organizing" className="pt-5">
          {mode === 'organizing' && <ProfileScheduleList mode="organizing" />}
        </Tabs.Panel>
      </Tabs>
    </section>
  );
};
