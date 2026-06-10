package com.enterprise.logagent.config;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.preauth.AbstractPreAuthenticatedProcessingFilter;

@Configuration
@EnableWebSecurity
public class AgentSecurityConfig {

    @Value("${agent.security.secret:super-secret-agent-key}")
    private String agentSecret;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/health", "/actuator/health").permitAll()
                .anyRequest().authenticated()
            )
            .addFilterBefore(new ApiKeyFilter(agentSecret), AbstractPreAuthenticatedProcessingFilter.class);
        return http.build();
    }

    private static class ApiKeyFilter extends AbstractPreAuthenticatedProcessingFilter {
        private final String expectedSecret;

        public ApiKeyFilter(String expectedSecret) {
            this.expectedSecret = expectedSecret;
            setAuthenticationManager(authentication -> {
                String principal = (String) authentication.getPrincipal();
                if (expectedSecret.equals(principal)) {
                    authentication.setAuthenticated(true);
                }
                return authentication;
            });
        }

        @Override
        protected Object getPreAuthenticatedPrincipal(HttpServletRequest request) {
            return request.getHeader("X-Agent-Secret");
        }

        @Override
        protected Object getPreAuthenticatedCredentials(HttpServletRequest request) {
            return "";
        }
    }
}
