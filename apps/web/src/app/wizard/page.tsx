import React from "react";
import Workbench from "../../components/Workbench";
import ExperimentalBanner from "./experimental-banner";

export const metadata = {
  title: "一键出片向导 · Milkfish Studio",
  description: "三步把口播逐字稿或 SRT 字幕变成高级动效分镜成片",
};

export default function WizardPage() {
  return (
    <>
      <ExperimentalBanner />
      <Workbench initialMode="wizard" />
    </>
  );
}
