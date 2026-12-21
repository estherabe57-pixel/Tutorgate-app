import React from "react";

const LOGO_URL = 'https://base44.app/api/apps/6af202025e65e7c4c774a5a1/files/mp/public/6af202025e65e7c4c774a5a1/46ec93238738851681e97ec647a66923_tutorgate-logo.jpg';

export default function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <img src={LOGO_URL} alt="TutorGate" className="mx-auto mb-4 h-14 w-auto object-contain" />
          <h1 className="text-page-title font-bold tracking-tight text-foreground">{title}</h1>
          {subtitle && <p className="text-muted-foreground mt-2">{subtitle}</p>}
        </div>
        <div className="bg-card rounded-2xl shadow-sm border border-border p-8">
          {children}
        </div>
        {footer && (
          <p className="text-center text-sm text-muted-foreground mt-6">{footer}</p>
        )}
      </div>
    </div>
  );
}
